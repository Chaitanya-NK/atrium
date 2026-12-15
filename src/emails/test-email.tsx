import { Heading, Text } from 'react-email';
import { EmailLayout } from './_components/email-layout';
import { EMAIL_THEME } from './_components/email-theme';

export interface TestEmailProps {
  name: string;
  sentAt: string;
}

/** A plain "it works" message: proves SES, DKIM and the template pipeline end to end. */
export default function TestEmail({ name, sentAt }: TestEmailProps) {
  return (
    <EmailLayout preview="Atrium can send email.">
      <Heading as="h1" style={EMAIL_THEME.heading}>
        Hi {name}, email works.
      </Heading>
      <Text style={EMAIL_THEME.text}>
        This message went from Atrium through Amazon SES, signed with your domain&apos;s DKIM key.
        If it landed in your inbox (not spam), password reset emails will too.
      </Text>
      <Text style={EMAIL_THEME.small}>Sent {sentAt}.</Text>
    </EmailLayout>
  );
}

TestEmail.PreviewProps = {
  name: 'Chaitanya',
  sentAt: '15 Dec 2026, 4:30 pm IST',
} satisfies TestEmailProps;
