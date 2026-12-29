import { EmailLayout } from './_components/email-layout';
import { EmailButton, EmailEyebrow, EmailHeading, EmailText } from './_components/email-parts';

export interface PolicyReminderEmailProps {
  name: string;
  email: string;
  title: string;
  version: number;
  /** "Sunday 10 January", or null without a date. */
  confirmBy: string | null;
  policyUrl: string;
}

/** HR's reminder to confirm a policy. */
export default function PolicyReminderEmail({
  name,
  email,
  title,
  version,
  confirmBy,
  policyUrl,
}: PolicyReminderEmailProps) {
  return (
    <EmailLayout
      preview={`Please read and confirm ${title}${confirmBy ? ` by ${confirmBy}` : ''}.`}
      tag="Policies"
      reason={`You're getting this because HR asked Atrium to remind ${email}.`}
    >
      <EmailEyebrow>Policies</EmailEyebrow>
      <EmailHeading>Please confirm {title}</EmailHeading>
      <EmailText>
        Hi {name}, HR asks everyone to read {title} (version {version}) and confirm it in Atrium
        {confirmBy ? ` by ${confirmBy}` : ''}. It takes a minute: open it, read it, and tick
        &ldquo;I&apos;ve read this&rdquo;.
      </EmailText>
      <EmailButton href={policyUrl}>Read and confirm</EmailButton>
    </EmailLayout>
  );
}

PolicyReminderEmail.PreviewProps = {
  name: 'Rahul',
  email: 'rahul.verma@lumen.example',
  title: 'Code of conduct',
  version: 3,
  confirmBy: 'Sunday 10 January',
  policyUrl: 'http://localhost:3000/policies/00000000-0000-0000-0000-000000000000',
} satisfies PolicyReminderEmailProps;
