import 'server-only';
import { z } from 'zod';
import { env } from '@/config/env';
import JoinerNudgeEmail from '@/emails/joiner-nudge-email';
import OnboardingDigestEmail from '@/emails/onboarding-digest-email';
import { callFn, execFn } from '@/server/db/call';
import { emailDayLong } from '@/server/email/email-dates';
import { sendEmail } from '@/server/email/send-email';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { ROUTES } from '@/shared/constants/routes';
import { todayIn } from '@/shared/utils/date.utils';
import { firstName } from '@/shared/utils/string.utils';
import { digestJoiners } from './onboarding-digest';

const Day = z.union([z.iso.date(), z.date().transform((d) => d.toISOString().slice(0, 10))]);

const DigestRowSchema = z.object({
  recipient_id: z.uuid(),
  name: z.string(),
  email: z.email(),
  items: z.array(
    z.object({
      joiner: z.string(),
      start_date: z.iso.date(),
      title: z.string(),
      due_date: z.iso.date(),
      late: z.boolean(),
    }),
  ),
});

const NudgeRowSchema = z.object({
  recipient_id: z.uuid(),
  onboarding_id: z.uuid(),
  name: z.string(),
  email: z.email(),
  start_date: Day,
  todos: z.array(z.string()),
});

const tasks = (n: number) => `${n} onboarding ${n === 1 ? 'task' : 'tasks'}`;

/** "2 onboarding tasks due today", "1 onboarding task overdue", "3 onboarding tasks, 1 overdue". */
export function digestSubject(total: number, late: number): string {
  if (late === 0) return `${tasks(total)} due today`;
  if (late === total) return `${tasks(total)} overdue`;
  return `${tasks(total)}, ${late} overdue`;
}

/**
 * Weekday mornings: one email per person with onboarding tasks due today or late. The database
 * claims each person once a day; a failed email gives its claim back. Returns how many went.
 */
export async function runOnboardingDigest(today = todayIn(APP_TIME_ZONE)): Promise<number> {
  const due = await callFn('job_claim_onboarding_digest', [today], DigestRowSchema);
  let sent = 0;
  for (const person of due) {
    const late = person.items.filter((i) => i.late).length;
    const total = person.items.length;
    try {
      await sendEmail({
        kind: 'onboarding',
        to: person.email,
        subject: digestSubject(total, late),
        body: (
          <OnboardingDigestEmail
            name={firstName(person.name)}
            email={person.email}
            total={total}
            late={late}
            joiners={digestJoiners(person.items, today)}
            onboardingUrl={`${env.ATRIUM_APP_URL}${ROUTES.onboarding}`}
          />
        ),
      });
      sent += 1;
    } catch (error) {
      console.error(`Onboarding digest to ${person.recipient_id} failed`, error);
      await execFn('job_release_onboarding_email', ['digest', person.recipient_id, null, today]);
    }
  }
  return sent;
}

/** Two days before day 1: a nudge to joiners with to-dos still open. Returns how many went. */
export async function runJoinerNudges(today = todayIn(APP_TIME_ZONE)): Promise<number> {
  const due = await callFn('job_claim_joiner_nudges', [today], NudgeRowSchema);
  let sent = 0;
  for (const joiner of due) {
    try {
      await sendEmail({
        kind: 'onboarding',
        to: joiner.email,
        subject: `A few things to finish before ${emailDayLong(joiner.start_date)}`,
        body: (
          <JoinerNudgeEmail
            name={firstName(joiner.name)}
            email={joiner.email}
            startDay={emailDayLong(joiner.start_date)}
            todos={joiner.todos}
            welcomeUrl={`${env.ATRIUM_APP_URL}${ROUTES.welcome}`}
          />
        ),
      });
      sent += 1;
    } catch (error) {
      console.error(`Joiner nudge to ${joiner.recipient_id} failed`, error);
      await execFn('job_release_onboarding_email', [
        'nudge',
        joiner.recipient_id,
        joiner.onboarding_id,
        today,
      ]);
    }
  }
  return sent;
}
