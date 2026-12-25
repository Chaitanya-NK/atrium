import { EmailLayout } from './_components/email-layout';
import {
  EmailButton,
  EmailDetails,
  EmailEyebrow,
  EmailHeading,
  EmailText,
} from './_components/email-parts';

export interface JoinerNudgeEmailProps {
  name: string;
  email: string;
  /** "Monday 4 January" */
  startDay: string;
  todos: string[];
  welcomeUrl: string;
}

/** Two days before day 1, to a joiner with to-dos still open. */
export default function JoinerNudgeEmail({
  name,
  email,
  startDay,
  todos,
  welcomeUrl,
}: JoinerNudgeEmailProps) {
  return (
    <EmailLayout
      preview={`A few things to finish before ${startDay}.`}
      tag="Welcome"
      reason={`You're getting this because ${email} is joining and has a welcome page in Atrium.`}
    >
      <EmailEyebrow>Almost there</EmailEyebrow>
      <EmailHeading>See you on {startDay}</EmailHeading>
      <EmailText>
        Hi {name}, we&apos;re looking forward to your first day. A few things are still open on your
        welcome page; finishing them now means day one is about people, not paperwork.
      </EmailText>
      <EmailDetails
        title="Still to do"
        rows={todos.map((t, i) => ({ label: `${i + 1}.`, value: t }))}
      />
      <EmailButton href={welcomeUrl}>Open my welcome page</EmailButton>
    </EmailLayout>
  );
}

JoinerNudgeEmail.PreviewProps = {
  name: 'Arnav',
  email: 'arnav.mehta@lumen.example',
  startDay: 'Saturday 26 December',
  todos: ['Add your bank details for payroll', 'Upload your ID proof and signed contract'],
  welcomeUrl: 'http://localhost:3000/welcome',
} satisfies JoinerNudgeEmailProps;
