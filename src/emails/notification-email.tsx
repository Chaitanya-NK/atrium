import { EmailLayout } from './_components/email-layout';
import { EmailButton, EmailEyebrow, EmailText } from './_components/email-parts';

export interface NotificationEmailProps {
  name: string;
  email: string;
  /** "Leave", "Helpdesk"… */
  label: string;
  lead: string;
  bold: string;
  rest: string;
  /** Absolute; null when there's nothing to open. */
  url: string | null;
  settingsUrl: string;
}

/** The plain email for a notification that has no email of its own. */
export default function NotificationEmail({
  name,
  email,
  label,
  lead,
  bold,
  rest,
  url,
  settingsUrl,
}: NotificationEmailProps) {
  const sentence = `${lead}${bold}${rest}`;
  return (
    <EmailLayout
      preview={sentence}
      tag={label}
      reason={`You're getting this at ${email} because of your notification choices in Atrium. Change them: ${settingsUrl}`}
    >
      <EmailEyebrow>{label}</EmailEyebrow>
      <EmailText>Hi {name},</EmailText>
      <EmailText>
        {lead}
        <strong>{bold}</strong>
        {rest}
      </EmailText>
      {url ? <EmailButton href={url}>Open in Atrium</EmailButton> : null}
    </EmailLayout>
  );
}

NotificationEmail.PreviewProps = {
  name: 'Arjun',
  email: 'arjun.rao@lumen.example',
  label: 'Needs your approval',
  lead: '',
  bold: 'Rahul Verma',
  rest: ' asked for casual leave: Tue 5 Jan – Thu 7 Jan, 3 days',
  url: 'http://localhost:3000/leaves/approvals',
  settingsUrl: 'http://localhost:3000/settings',
} satisfies NotificationEmailProps;
