import 'server-only';
import { z } from 'zod';
import { env } from '@/config/env';
import TimesheetReminderEmail from '@/emails/timesheet-reminder-email';
import { callFn, execFn } from '@/server/db/call';
import { sendEmail } from '@/server/email/send-email';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { ROUTES } from '@/shared/constants/routes';
import { addDaysToDateOnly, todayIn } from '@/shared/utils/date.utils';
import { firstName } from '@/shared/utils/string.utils';

const ReminderRowSchema = z.object({
  employee_id: z.uuid(),
  name: z.string(),
  email: z.email(),
  week_start: z.union([z.iso.date(), z.date().transform((d) => d.toISOString().slice(0, 10))]),
  draft_hours: z.coerce.number(),
});

const shortDay = (day: string) =>
  new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );

/**
 * On weekdays, emails everyone who hasn't submitted last week's timesheet. The database claims
 * each person and week once, so the first run of the week sends and later runs send nothing.
 * A failed email gives its claim back and doesn't stop the rest. Returns how many were sent.
 */
export async function runTimesheetReminders(today = todayIn(APP_TIME_ZONE)): Promise<number> {
  const due = await callFn('job_claim_timesheet_reminders', [today], ReminderRowSchema);
  let sent = 0;
  for (const person of due) {
    const week = `${shortDay(person.week_start)} – ${shortDay(addDaysToDateOnly(person.week_start, 6))}`;
    try {
      await sendEmail({
        kind: 'reminder',
        to: person.email,
        subject: `Your timesheet for ${week} isn't submitted yet`,
        body: (
          <TimesheetReminderEmail
            name={firstName(person.name)}
            email={person.email}
            week={week}
            draftHours={person.draft_hours}
            timesheetUrl={`${env.ATRIUM_APP_URL}${ROUTES.timesheet}?week=${person.week_start}`}
          />
        ),
      });
      sent += 1;
    } catch (error) {
      console.error(`Timesheet reminder to ${person.employee_id} failed`, error);
      // Give the claim back, so tomorrow's run tries again.
      await execFn('job_release_timesheet_reminder', [person.employee_id, person.week_start]);
    }
  }
  return sent;
}
