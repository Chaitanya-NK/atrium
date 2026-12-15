import { EmailLayout } from './_components/email-layout';
import {
  EmailButton,
  EmailDetails,
  EmailEyebrow,
  EmailHeading,
  EmailNotice,
  EmailText,
} from './_components/email-parts';
import { EMAIL_THEME } from './_components/email-theme';

export interface PasswordChangedEmailProps {
  name: string;
  email: string;
  changedAt: string;
  device: string | null;
  ipAddress: string | null;
  /** Where to start another reset, if this wasn't them. */
  resetUrl: string;
}

/** Sent after a password reset, so the owner hears about it even if someone else did it. */
export default function PasswordChangedEmail({
  name,
  email,
  changedAt,
  device,
  ipAddress,
  resetUrl,
}: PasswordChangedEmailProps) {
  return (
    <EmailLayout
      preview="Your Atrium password was changed, and every device was signed out."
      tag="Security"
      reason={`You're getting this because the password for ${email} was changed.`}
    >
      <EmailEyebrow>Password changed</EmailEyebrow>
      <EmailHeading>Your password was changed</EmailHeading>
      <EmailText>
        Hi {name}, the password for <span style={EMAIL_THEME.strong}>{email}</span> was just
        changed. To be safe, Atrium signed you out on every device: sign in again with the new
        password.
      </EmailText>

      <EmailDetails
        title="About this change"
        rows={[
          { label: 'Changed', value: changedAt },
          ...(device ? [{ label: 'Device', value: device }] : []),
          ...(ipAddress ? [{ label: 'IP address', value: ipAddress }] : []),
        ]}
      />

      <EmailNotice title="Wasn't you?">
        Someone may know your email and have access to your inbox. Reset your password again right
        away, then tell your IT team.
      </EmailNotice>

      <EmailButton href={resetUrl}>Reset my password</EmailButton>
    </EmailLayout>
  );
}

PasswordChangedEmail.PreviewProps = {
  name: 'Arjun',
  email: 'arjun.rao@lumen.example',
  changedAt: '15 Dec 2026, 4:34 pm IST',
  device: 'Chrome on Windows',
  ipAddress: '203.0.113.42',
  resetUrl: 'http://localhost:3000/forgot-password',
} satisfies PasswordChangedEmailProps;
