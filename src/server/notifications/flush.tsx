import 'server-only';
import { after } from 'next/server';
import { z } from 'zod';
import { env } from '@/config/env';
import NotificationEmail from '@/emails/notification-email';
import { callFn, execFn } from '@/server/db/call';
import { sendEmail } from '@/server/email/send-email';
import { ROUTES } from '@/shared/constants/routes';
import { buildIcs } from '@/shared/utils/ics';
import { firstName } from '@/shared/utils/string.utils';
import type { EmailAttachment } from '@/server/email/email.types';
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

const EVENT_LINK = /^\/events\?id=([0-9a-f-]{36})$/;

const IcsRowSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  about: z.string(),
  starts_at: z.date(),
  ends_at: z.date(),
  place: z.string().nullable(),
  meeting_url: z.string().nullable(),
  organiser: z.string(),
  cancelled: z.boolean(),
  updated_at: z.date(),
});

/** An email about an event carries its calendar file (an update or a cancellation too). */
async function eventAttachment(link: string | null, email: string): Promise<EmailAttachment[]> {
  const id = link?.match(EVENT_LINK)?.[1];
  if (!id) return [];
  const [row] = await callFn('job_event_ics', [id, email], IcsRowSchema);
  if (!row) return [];
  const ics = buildIcs({
    uid: `${row.id}@atrium`,
    title: row.title,
    description: `${row.about}\n\n${env.ATRIUM_APP_URL}/events?id=${row.id}`.trim(),
    start: row.starts_at,
    end: row.ends_at,
    location: row.place,
    url: null,
    organiser: row.organiser,
    cancelled: row.cancelled,
    updated: row.updated_at,
  });
  return [
    { fileName: 'event.ics', contentType: 'text/calendar', content: new TextEncoder().encode(ics) },
  ];
}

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
        const attachments =
          row.kind === 'company' ? await eventAttachment(row.link, row.email) : [];
        await sendEmail({
          to: row.email,
          attachments,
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
