import 'server-only';
import { render } from 'react-email';
import { z } from 'zod';
import { callFn } from '@/server/db/call';
import type { NotificationKindName } from '@/server/notifications/kinds';
import { env } from '@/config/env';
import { EMAIL_FROM } from './email.constants';
import type { EmailRequest, OutgoingEmail } from './email.types';
import { sendViaSes } from './ses';

const AllowedRow = z.object({ allowed: z.boolean() });

/** The recipient's choice for this kind. Not a user's address: allowed. */
async function emailAllowed(to: string, kind: NotificationKindName): Promise<boolean> {
  const [row] = await callFn('notifications_email_allowed', [to, kind], AllowedRow);
  return row?.allowed ?? true;
}

/**
 * Renders a React Email template (HTML plus a plain-text copy, which spam filters expect)
 * and sends it. With ATRIUM_EMAIL_TRANSPORT=log it prints the text instead: CI and offline work.
 */
export async function sendEmail({
  to,
  subject,
  body,
  attachments = [],
  kind,
}: EmailRequest): Promise<{ messageId: string }> {
  if (kind && !(await emailAllowed(to, kind))) {
    return { messageId: 'skipped' };
  }
  const [html, text] = await Promise.all([render(body), render(body, { plainText: true })]);
  const email: OutgoingEmail = {
    from: EMAIL_FROM,
    replyTo: env.ATRIUM_EMAIL_REPLY_TO,
    to,
    subject,
    html,
    text,
    attachments,
  };

  if (env.ATRIUM_EMAIL_TRANSPORT === 'log') {
    const files = attachments
      .map((a) => `${a.fileName} (${a.content.byteLength} bytes)`)
      .join(', ');
    console.info(
      `[email] to=${to} subject="${subject}"${files ? ` attachments=${files}` : ''}\n${text}`,
    );
    return { messageId: 'logged' };
  }
  return { messageId: await sendViaSes(email) };
}
