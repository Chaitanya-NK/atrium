import { EmailLayout } from './_components/email-layout';
import { EmailDetails, EmailEyebrow, EmailHeading, EmailText } from './_components/email-parts';

export interface TestEmailProps {
  name: string;
  sentAt: string;
}

/** A plain "it works" message: proves SES, DKIM and the template pipeline end to end. */
export default function TestEmail({ name, sentAt }: TestEmailProps) {
  return (
    <EmailLayout
      preview="Atrium can send email."
      tag="System"
      reason="You're getting this because someone ran Atrium's email test."
    >
      <EmailEyebrow>Test</EmailEyebrow>
      <EmailHeading>Hi {name}, email works</EmailHeading>
      <EmailText>
        This message went from Atrium through Amazon SES, signed with your domain&apos;s DKIM key.
        If it landed in your inbox, not spam, password reset emails will too.
      </EmailText>
      <EmailDetails
        title="Delivery"
        rows={[
          { label: 'Sent', value: sentAt },
          { label: 'Via', value: 'Amazon SES · ap-south-1' },
        ]}
      />
    </EmailLayout>
  );
}

TestEmail.PreviewProps = {
  name: 'Chaitanya',
  sentAt: '15 Dec 2026, 4:30 pm IST',
} satisfies TestEmailProps;
