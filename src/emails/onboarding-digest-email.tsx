import { EmailLayout } from './_components/email-layout';
import {
  EmailButton,
  EmailDetails,
  EmailEyebrow,
  EmailHeading,
  EmailText,
} from './_components/email-parts';

export interface DigestJoiner {
  /** "Riya Kapoor · starts Mon 4 Jan" */
  heading: string;
  /** "Laptop ready on their desk · due Sat 2 Jan", "… · late since Thu 24 Dec" */
  tasks: { label: string; value: string }[];
}

export interface OnboardingDigestEmailProps {
  name: string;
  email: string;
  total: number;
  late: number;
  joiners: DigestJoiner[];
  onboardingUrl: string;
}

/** Weekday mornings, to anyone with onboarding tasks due today or late. */
export default function OnboardingDigestEmail({
  name,
  email,
  total,
  late,
  joiners,
  onboardingUrl,
}: OnboardingDigestEmailProps) {
  const count = `${total} onboarding ${total === 1 ? 'task' : 'tasks'}`;
  return (
    <EmailLayout
      preview={`${count} for people joining${late > 0 ? `, ${late} late` : ''}.`}
      tag="Onboarding"
      reason={`You're getting this because ${email} has onboarding tasks in Atrium.`}
    >
      <EmailEyebrow>Onboarding</EmailEyebrow>
      <EmailHeading>Today&apos;s tasks for people joining</EmailHeading>
      <EmailText>
        Hi {name}, you have {count} due today or overdue
        {late > 0 ? `, ${late} of them late` : ''}. Ticking them off keeps everyone&apos;s first
        days smooth.
      </EmailText>
      {joiners.map((j) => (
        <EmailDetails key={j.heading} title={j.heading} rows={j.tasks} />
      ))}
      <EmailButton href={onboardingUrl}>Open onboarding</EmailButton>
    </EmailLayout>
  );
}

OnboardingDigestEmail.PreviewProps = {
  name: 'Vikram',
  email: 'vikram.singh@lumen.example',
  total: 3,
  late: 1,
  joiners: [
    {
      heading: 'Arnav Mehta · starts Sat 26 Dec',
      tasks: [{ label: 'Laptop ready on their desk', value: 'late since Thu 24 Dec' }],
    },
    {
      heading: 'Riya Kapoor · starts Mon 4 Jan',
      tasks: [
        { label: 'Monitor on their desk', value: 'due today' },
        { label: 'Headset', value: 'due today' },
      ],
    },
  ],
  onboardingUrl: 'http://localhost:3000/onboarding',
} satisfies OnboardingDigestEmailProps;
