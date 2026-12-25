import { EmailLayout } from './_components/email-layout';
import { EmailButton, EmailEyebrow, EmailHeading, EmailText } from './_components/email-parts';

export interface JoinerReadyEmailProps {
  name: string;
  email: string;
  joiner: string;
  /** "Monday 4 January" */
  startDay: string;
  checklistUrl: string;
}

/** To the manager, once, when their joiner has done every to-do due before day 1. */
export default function JoinerReadyEmail({
  name,
  email,
  joiner,
  startDay,
  checklistUrl,
}: JoinerReadyEmailProps) {
  return (
    <EmailLayout
      preview={`${joiner} has done everything before day 1.`}
      tag="Onboarding"
      reason={`You're getting this because ${email} manages someone joining in Atrium.`}
    >
      <EmailEyebrow>Onboarding</EmailEyebrow>
      <EmailHeading>{joiner} is all set</EmailHeading>
      <EmailText>
        Hi {name}, {joiner} has finished every to-do before their first day: details, bank,
        documents and welcome kit. They start on {startDay}. Check your own tasks for the first week
        are ready too.
      </EmailText>
      <EmailButton href={checklistUrl}>Open onboarding</EmailButton>
    </EmailLayout>
  );
}

JoinerReadyEmail.PreviewProps = {
  name: 'Neha',
  email: 'neha.gupta@lumen.example',
  joiner: 'Riya Kapoor',
  startDay: 'Monday 4 January',
  checklistUrl: 'http://localhost:3000/onboarding',
} satisfies JoinerReadyEmailProps;
