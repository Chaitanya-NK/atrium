import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { env } from '@/config/env';
import ExitLettersEmail from '@/emails/exit-letters-email';
import LettersToApproveEmail from '@/emails/letters-to-approve-email';
import { callFn, execFn } from '@/server/db/call';
import { emailDayLong } from '@/server/email/email-dates';
import type { EmailAttachment } from '@/server/email/email.types';
import { sendEmail } from '@/server/email/send-email';
import { storage } from '@/server/storage/s3';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { ROUTES } from '@/shared/constants/routes';
import { todayIn } from '@/shared/utils/date.utils';
import { fillLetter, letterDate } from '@/shared/utils/letters';
import { firstName } from '@/shared/utils/string.utils';
import { letterFileName, letterReference, renderLetterPdf } from './letter-pdf';

const Day = z.union([z.iso.date(), z.date().transform((d) => d.toISOString().slice(0, 10))]);

const DueRow = z.object({
  letter_id: z.uuid(),
  kind: z.string(),
  heading: z.string(),
  body: z.string(),
  employee_id: z.uuid(),
  name: z.string(),
  emp_code: z.string(),
  title: z.string(),
  department: z.string(),
  join_date: Day,
  last_day: Day,
  exit_reason: z.string().nullable(),
  pronouns: z.string().nullable(),
  status: z.string(),
  work_email: z.string(),
  personal_email: z.string().nullable(),
  signatory_name: z.string().nullable(),
  signatory_title: z.string().nullable(),
  company_name: z.string(),
  address: z.string(),
});
type DueRow = z.infer<typeof DueRow>;

/** Where letters to one person go: their personal address, and work while it still works. */
function recipients(row: DueRow): string[] {
  const to = new Set<string>();
  if (row.personal_email) to.add(row.personal_email);
  if (row.status === 'notice_period') to.add(row.work_email);
  return [...to];
}

/** Makes one letter's PDF from its frozen wording, as the leaver will see it. */
async function makePdf(row: DueRow): Promise<EmailAttachment> {
  const letter = fillLetter(row.heading, row.body, {
    name: row.name,
    empCode: row.emp_code,
    title: row.title,
    department: row.department,
    joinDate: row.join_date,
    lastDay: row.last_day,
    exitReason: row.exit_reason,
    pronouns: row.pronouns,
  });
  const pdf = await renderLetterPdf({
    letter,
    letterhead: { companyName: row.company_name, address: row.address },
    date: letterDate(row.last_day),
    reference: letterReference(row.emp_code, row.kind),
    signatory: row.signatory_name
      ? { name: row.signatory_name, title: row.signatory_title ?? '' }
      : null,
  });
  return {
    fileName: letterFileName(row.name, letter.heading),
    contentType: 'application/pdf',
    content: new Uint8Array(pdf),
  };
}

export interface SentLetters {
  sent: number;
  failed: number;
}

/**
 * Sends every approved letter whose day has come (one person's, when employeeId is given):
 * the PDF is filed in their documents, then emailed. A letter that fails stays unsent, so the
 * next run tries again; an email that fails is logged, and the letter is still in Documents.
 */
export async function sendDueLetters(employeeId?: string): Promise<SentLetters> {
  const due = (await callFn('job_exit_letters_due', [todayIn(APP_TIME_ZONE)], DueRow)).filter(
    (row) => !employeeId || row.employee_id === employeeId,
  );

  const byPerson = new Map<string, { row: DueRow; files: EmailAttachment[]; titles: string[] }>();
  let failed = 0;
  for (const row of due) {
    try {
      const file = await makePdf(row);
      const key = `letters/${randomUUID()}.pdf`;
      await storage.put(key, file.content, file.contentType);
      await execFn('job_exit_letter_sent', [
        row.letter_id,
        key,
        file.fileName,
        file.content.byteLength,
      ]);
      const entry = byPerson.get(row.employee_id) ?? { row, files: [], titles: [] };
      entry.files.push(file);
      entry.titles.push(row.heading);
      byPerson.set(row.employee_id, entry);
    } catch (error) {
      failed += 1;
      console.error(`Letter ${row.letter_id} could not be sent`, error);
    }
  }

  for (const { row, files, titles } of byPerson.values()) {
    for (const to of recipients(row)) {
      try {
        await sendEmail({
          to,
          subject: `Your ${titles.join(' and ').toLowerCase()} from ${row.company_name}`,
          body: (
            <ExitLettersEmail
              name={firstName(row.name)}
              email={to}
              company={row.company_name}
              letters={titles}
              lastDay={emailDayLong(row.last_day)}
            />
          ),
          attachments: files,
        });
      } catch (error) {
        console.error(`Letters email to ${row.name} failed`, error);
      }
    }
  }
  return { sent: due.length - failed, failed };
}

const ReminderRow = z.object({
  employee_id: z.uuid(),
  name: z.string(),
  last_day: Day,
  missing: z.number().int(),
});
const RecipientRow = z.object({ name: z.string(), email: z.string() });

/** Once a day: tells HR whose letters still need approving. Returns how many people. */
export async function remindLettersToApprove(): Promise<number> {
  const today = todayIn(APP_TIME_ZONE);
  const people = await callFn('job_exit_letter_reminders', [today], ReminderRow);
  if (people.length === 0) return 0;
  const hr = await callFn('job_exit_hr_recipients', [], RecipientRow);
  const list = people.map((p) => ({
    name: p.name,
    when: `${p.last_day < today ? 'left' : 'last day'} ${emailDayLong(p.last_day)}`,
    missing: p.missing,
    url: `${env.ATRIUM_APP_URL}${ROUTES.employee(p.employee_id)}`,
  }));
  for (const person of hr) {
    try {
      await sendEmail({
        kind: 'leaving',
        to: person.email,
        subject:
          people.length === 1
            ? `Letters to approve for ${people[0]!.name}`
            : `Letters to approve for ${people.length} leavers`,
        body: (
          <LettersToApproveEmail name={firstName(person.name)} email={person.email} people={list} />
        ),
      });
    } catch (error) {
      console.error('Letters reminder failed', error);
    }
  }
  return people.length;
}
