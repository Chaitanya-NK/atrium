import { EmailLayout } from './_components/email-layout';
import { EmailButton, EmailEyebrow, EmailHeading, EmailText } from './_components/email-parts';
import { EMAIL_THEME } from './_components/email-theme';

export interface AssetRequestEmailProps {
  /** First name of the IT person, for the greeting. */
  name: string;
  email: string;
  /** Who asked, in full. */
  requester: string;
  /** 'new': asking for something. 'problem': reporting one. */
  kind: 'new' | 'problem';
  /** What it's about, already worded: "Accessory · Second monitor", or "LT-014 · MacBook Pro". */
  subject: string;
  details: string;
  /** Why they need it; only for something new. */
  reason: string | null;
  requestsUrl: string;
}

/** Sent to each IT person when someone asks for something or reports a problem. */
export default function AssetRequestEmail({
  name,
  email,
  requester,
  kind,
  subject,
  details,
  reason,
  requestsUrl,
}: AssetRequestEmailProps) {
  const heading =
    kind === 'new' ? `${requester} is asking for something` : `${requester} reported a problem`;
  return (
    <EmailLayout
      preview={`${heading}: ${subject}`}
      tag="Assets"
      reason={`You're getting this because ${email} is in IT in Atrium.`}
    >
      <EmailEyebrow>Assets</EmailEyebrow>
      <EmailHeading>{heading}</EmailHeading>
      <EmailText>
        Hi {name}, <span style={EMAIL_THEME.strong}>{subject}</span>
      </EmailText>
      <EmailText>&ldquo;{details}&rdquo;</EmailText>
      {reason ? <EmailText>Why: {reason}</EmailText> : null}
      <EmailButton href={requestsUrl}>Open requests</EmailButton>
    </EmailLayout>
  );
}

AssetRequestEmail.PreviewProps = {
  name: 'Sameer',
  email: 'sameer.khan@lumen.example',
  requester: 'Rahul Verma',
  kind: 'new',
  subject: 'Accessory · Second monitor',
  details: 'Second monitor',
  reason: "I'm on two projects and switch between design files and code all day.",
  requestsUrl: 'http://localhost:3000/assets?tab=requests',
} satisfies AssetRequestEmailProps;
