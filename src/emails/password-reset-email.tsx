import { EmailLayout } from './_components/email-layout';
import {
  EmailButton,
  EmailDetails,
  EmailEyebrow,
  EmailFallbackLink,
  EmailHeading,
  EmailNotice,
  EmailText,
} from './_components/email-parts';
import { EMAIL_THEME } from './_components/email-theme';

export interface PasswordResetEmailProps {
  /** First name, for the greeting. */
  name: string;
  email: string;
  resetUrl: string;
  expiresInMinutes: number;
  /** Already formatted in the person's time zone, e.g. "15 Dec 2026, 4:59 pm IST". */
  expiresAt: string;
  requestedAt: string;
  /** "Chrome on Windows", when the browser said. */
  device: string | null;
  ipAddress: string | null;
}

/** Sent when someone asks to reset their password. The link works once. */
export default function PasswordResetEmail({
  name,
  email,
  resetUrl,
  expiresInMinutes,
  expiresAt,
  requestedAt,
  device,
  ipAddress,
}: PasswordResetEmailProps) {
  const details = [
    { label: 'Requested', value: requestedAt },
    ...(device ? [{ label: 'Device', value: device }] : []),
    ...(ipAddress ? [{ label: 'IP address', value: ipAddress }] : []),
    { label: 'Link expires', value: expiresAt },
  ];

  return (
    <EmailLayout
      preview={`Reset your Atrium password. The link expires in ${expiresInMinutes} minutes.`}
      tag="Security"
      reason={`You're getting this because someone asked to reset the password for ${email}.`}
    >
      <EmailEyebrow>Password reset</EmailEyebrow>
      <EmailHeading>Reset your password</EmailHeading>
      <EmailText>
        Hi {name}, we got a request to reset the password for your Atrium account{' '}
        <span style={EMAIL_THEME.strong}>{email}</span>. Choose a new one with the button below.
      </EmailText>

      <EmailButton
        href={resetUrl}
        hint={`The link works once and expires in ${expiresInMinutes} minutes.`}
      >
        Choose a new password
      </EmailButton>

      <EmailDetails title="About this request" rows={details} />

      <EmailNotice title="Didn't ask for this?">
        You can ignore this email: your password stays the same. If these keep arriving, someone may
        be trying to get into your account, so let your IT team know.
      </EmailNotice>

      <EmailFallbackLink
        href={resetUrl}
        label="Button not working? Paste this link into your browser:"
      />
    </EmailLayout>
  );
}

PasswordResetEmail.PreviewProps = {
  name: 'Arjun',
  email: 'arjun.rao@lumen.example',
  resetUrl: 'http://localhost:3000/reset-password?token=Qm9vdHN0cmFwLXJlc2V0LXRva2VuLWV4YW1wbGU',
  expiresInMinutes: 30,
  expiresAt: '15 Dec 2026, 4:59 pm IST',
  requestedAt: '15 Dec 2026, 4:29 pm IST',
  device: 'Chrome on Windows',
  ipAddress: '203.0.113.42',
} satisfies PasswordResetEmailProps;
