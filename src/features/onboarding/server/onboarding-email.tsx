import 'server-only';
import { env } from '@/config/env';
import BuddyPickedEmail from '@/emails/buddy-picked-email';
import JoinerReadyEmail from '@/emails/joiner-ready-email';
import { emailDay, emailDayLong } from '@/server/email/email-dates';
import { sendEmail } from '@/server/email/send-email';
import { ROUTES } from '@/shared/constants/routes';
import { firstName } from '@/shared/utils/string.utils';
import type { BuddyEmailRow, ReadyEmailRow } from './welcome.repository';

const onboardingUrl = () => `${env.ATRIUM_APP_URL}${ROUTES.onboarding}`;

/** The change is already saved: a failed email is logged and undoes nothing. */
export async function emailBuddy(row: BuddyEmailRow): Promise<void> {
  try {
    await sendEmail({
      kind: 'onboarding',
      to: row.email,
      subject: `You're ${row.joiner}'s buddy: they start on ${emailDay(row.start_date)}`,
      body: (
        <BuddyPickedEmail
          name={firstName(row.name)}
          email={row.email}
          joiner={row.joiner}
          joinerTitle={row.title}
          location={row.location}
          manager={row.manager}
          startDay={emailDayLong(row.start_date)}
          tasks={row.tasks.map((t) => ({ label: t.title, value: emailDay(t.due_date) }))}
          onboardingUrl={onboardingUrl()}
        />
      ),
    });
  } catch (error) {
    console.error('Buddy email failed', error);
  }
}

/** Sent once (the database claimed it); a failure is logged, not retried. */
export async function emailManagerReady(row: ReadyEmailRow): Promise<void> {
  try {
    await sendEmail({
      kind: 'onboarding',
      to: row.email,
      subject: `${row.joiner} has done everything before day 1`,
      body: (
        <JoinerReadyEmail
          name={firstName(row.name)}
          email={row.email}
          joiner={row.joiner}
          startDay={emailDayLong(row.start_date)}
          checklistUrl={onboardingUrl()}
        />
      ),
    });
  } catch (error) {
    console.error(`Joiner-ready email to ${row.manager_id} failed`, error);
  }
}
