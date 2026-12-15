import 'server-only';
import { render } from 'react-email';
import { env } from '@/config/env';
import { EMAIL_FROM } from './email.constants';
import type { EmailRequest, OutgoingEmail } from './email.types';
import { sendViaSes } from './ses';

/**
 * Renders a React Email template (HTML plus a plain-text copy, which spam filters expect)
 * and sends it. With ATRIUM_EMAIL_TRANSPORT=log it prints the text instead: CI and offline work.
 */
export async function sendEmail({
  to,
  subject,
  body,
}: EmailRequest): Promise<{ messageId: string }> {
  const [html, text] = await Promise.all([render(body), render(body, { plainText: true })]);
  const email: OutgoingEmail = {
    from: EMAIL_FROM,
    replyTo: env.ATRIUM_EMAIL_REPLY_TO,
    to,
    subject,
    html,
    text,
  };

  if (env.ATRIUM_EMAIL_TRANSPORT === 'log') {
    console.info(`[email] to=${to} subject="${subject}"\n${text}`);
    return { messageId: 'logged' };
  }
  return { messageId: await sendViaSes(email) };
}
