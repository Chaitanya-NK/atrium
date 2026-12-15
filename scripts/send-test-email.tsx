/**
 * Sends the test email through the real pipeline: template → render → SES.
 *   npm run email:test -- you@example.com
 *
 * Runs without the react-server condition, because React Email needs react-dom/server.
 * scripts/tsconfig.json stubs 'server-only' instead (the same trick the Vitest config uses).
 */
import TestEmail from '@/emails/test-email';
import { sendEmail } from '@/server/email/send-email';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';

async function main(): Promise<void> {
  const to = process.argv[2];
  if (!to) {
    console.error('Usage: npm run email:test -- you@example.com');
    process.exit(1);
  }

  const sentAt = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: APP_TIME_ZONE,
  }).format(new Date());

  const { messageId } = await sendEmail({
    to,
    subject: 'Atrium test email',
    body: <TestEmail name={to.split('@')[0] ?? 'there'} sentAt={sentAt} />,
  });
  console.log(`Sent. SES message id: ${messageId}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
