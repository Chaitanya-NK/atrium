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

export interface InviteEmailProps {
  /** First name, for the greeting. */
  name: string;
  email: string;
  /** Who sent it, e.g. "Ananya Sharma". Null if that account is gone. */
  inviterName: string | null;
  title: string;
  /** "Design · Bengaluru" */
  team: string;
  managerName: string | null;
  /** Already formatted, e.g. "Tue, 5 Jan 2027". */
  startDate: string;
  inviteUrl: string;
  expiresInDays: number;
  /** Already formatted in the company's time zone. */
  expiresAt: string;
}

/** Sent when HR adds someone, and again whenever HR sends a new link. The link works once. */
export default function InviteEmail({
  name,
  email,
  inviterName,
  title,
  team,
  managerName,
  startDate,
  inviteUrl,
  expiresInDays,
  expiresAt,
}: InviteEmailProps) {
  const details = [
    { label: 'Role', value: title },
    { label: 'Team', value: team },
    ...(managerName ? [{ label: 'Manager', value: managerName }] : []),
    { label: 'Starts', value: startDate },
    { label: 'Sign in as', value: email },
  ];

  return (
    <EmailLayout
      preview={`Set up your Atrium account before ${startDate}. The link works for ${expiresInDays} days.`}
      tag="Invitation"
      reason={`You're getting this because your company's HR team added ${email} to Atrium.`}
    >
      <EmailEyebrow>{"You're invited"}</EmailEyebrow>
      <EmailHeading>Welcome aboard, {name}</EmailHeading>
      <EmailText>
        {inviterName ? (
          <>
            <span style={EMAIL_THEME.strong}>{inviterName}</span> from HR set up your Atrium
            account.
          </>
        ) : (
          <>Your HR team set up your Atrium account.</>
        )}{' '}
        Atrium is where your company keeps people, leave, holidays and Moments. Set up your sign-in
        before your first day.
      </EmailText>

      <EmailButton href={inviteUrl} hint={`The link works once and expires on ${expiresAt}.`}>
        Set up my account
      </EmailButton>

      <EmailDetails title="Your first day" rows={details} />

      <EmailNotice title="Not expecting this?">
        {
          "If you haven't accepted a job with this company, you can ignore this email. Nobody can sign in to this account until the link is used."
        }
      </EmailNotice>

      <EmailFallbackLink
        href={inviteUrl}
        label="Button not working? Paste this link into your browser:"
      />
    </EmailLayout>
  );
}

InviteEmail.PreviewProps = {
  name: 'Sanjay',
  email: 'sanjay.kumar@lumen.example',
  inviterName: 'Ananya Sharma',
  title: 'Product Designer',
  team: 'Design · Bengaluru',
  managerName: 'Kavya Menon',
  startDate: 'Tue, 5 Jan 2027',
  inviteUrl: 'http://localhost:3000/accept-invite?token=Qm9vdHN0cmFwLWludml0ZS10b2tlbi1leGFtcGxl',
  expiresInDays: 7,
  expiresAt: '22 Dec 2026, 7:30 pm IST',
} satisfies InviteEmailProps;
