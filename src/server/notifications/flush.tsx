import 'server-only';
import { after } from 'next/server';
import { z } from 'zod';
import { env } from '@/config/env';
import NotificationEmail from '@/emails/notification-email';
import { callFn, execFn } from '@/server/db/call';
import { sendEmail } from '@/server/email/send-email';
import { ROUTES } from '@/shared/constants/routes';
import { firstName } from '@/shared/utils/string.utils';
import type { NotificationKindName } from './kinds';

const BATCH = 50;

/** Plain English for the email's label; the app shows translated names. */
const LABEL: Record<NotificationKindName, string> = {
  approval: 'Needs your approval',
  request: 'Your requests',
  helpdesk: 'Helpdesk',
  reminder: 'Reminder',
  people: 'People and moments',
  onboarding: 'Onboarding',
  leaving: 'Leaving',
  company: 'Announcements and events',
  security: 'Sign-in and security',
};

const ClaimRow = z.object({
  id: z.uuid(),
  email: z.string(),
  name: z.string(),
  kind: z.enum([
    'approval',
    'request',
    'helpdesk',
    'reminder',
    'people',
    'onboarding',
    'leaving',
    'company',
    'security',
  ]),
  lead: z.string(),
  bold: z.string(),
  rest: z.string(),
  link: z.string().nullable(),
});

/**
 * Sends the notification emails waiting in the database: called right after a change, and by
 * the daily job for anything left. Each is claimed before it's sent, so two runs never send one
 * twice; a failed send is marked failed and logged.
 */
export async function flushNotificationEmails(): Promise<number> {
  let sent = 0;
  for (let round = 0; round < 10; round += 1) {
    const rows = await callFn('job_notification_emails_claim', [BATCH], ClaimRow);
    for (const row of rows) {
      try {
        await sendEmail({
          to: row.email,
          subject: `${row.lead}${row.bold}${row.rest}`.slice(0, 140),
          body: (
            <NotificationEmail
              name={firstName(row.name)}
              email={row.email}
              label={LABEL[row.kind]}
              lead={row.lead}
              bold={row.bold}
              rest={row.rest}
              url={row.link ? `${env.ATRIUM_APP_URL}${row.link}` : null}
              settingsUrl={`${env.ATRIUM_APP_URL}${ROUTES.settings}`}
            />
          ),
        });
        sent += 1;
      } catch (error) {
        console.error(`Notification email ${row.id} failed`, error);
        await execFn('job_notification_email_failed', [row.id]).catch(() => undefined);
      }
    }
    if (rows.length < BATCH) break;
  }
  return sent;
}

/** Queues a flush after the response, where a request is in progress; never throws. */
export async function flushAfterResponse(): Promise<void> {
  try {
    after(() => flushNotificationEmails().catch((e) => console.error('Notification flush', e)));
  } catch {
    // Outside a request (a script, a test): the daily job sends them.
  }
}
