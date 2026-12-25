import { EmailLayout } from './_components/email-layout';
import {
  EmailButton,
  EmailDetails,
  EmailEyebrow,
  EmailHeading,
  EmailText,
} from './_components/email-parts';

export interface BuddyPickedEmailProps {
  name: string;
  email: string;
  joiner: string;
  joinerTitle: string;
  location: string;
  manager: string | null;
  /** "Monday 4 January" */
  startDay: string;
  tasks: { label: string; value: string }[];
  onboardingUrl: string;
}

/** To the colleague just picked to show a joiner around. */
export default function BuddyPickedEmail({
  name,
  email,
  joiner,
  joinerTitle,
  location,
  manager,
  startDay,
  tasks,
  onboardingUrl,
}: BuddyPickedEmailProps) {
  return (
    <EmailLayout
      preview={`You're ${joiner}'s buddy: they start on ${startDay}.`}
      tag="Onboarding"
      reason={`You're getting this because ${email} was picked as a buddy in Atrium.`}
    >
      <EmailEyebrow>You&apos;re a buddy</EmailEyebrow>
      <EmailHeading>Show {joiner} around</EmailHeading>
      <EmailText>
        Hi {name}, {manager ? `${manager} picked you` : 'you were picked'} to be {joiner}&apos;s
        buddy. They join as {joinerTitle} in {location} on {startDay}. A buddy is the friendly face
        for the first weeks: lunch on day one, where things are, and who to ask.
      </EmailText>
      {tasks.length > 0 ? <EmailDetails title="Your buddy tasks" rows={tasks} /> : null}
      <EmailButton href={onboardingUrl}>See my onboarding tasks</EmailButton>
    </EmailLayout>
  );
}

BuddyPickedEmail.PreviewProps = {
  name: 'Karthik',
  email: 'karthik.subramanian@lumen.example',
  joiner: 'Riya Kapoor',
  joinerTitle: 'Frontend Engineer',
  location: 'Hyderabad',
  manager: 'Neha Gupta',
  startDay: 'Monday 4 January',
  tasks: [
    { label: 'Lunch on day one', value: 'Mon 4 Jan' },
    { label: 'Pair on a first small change', value: 'Wed 6 Jan' },
  ],
  onboardingUrl: 'http://localhost:3000/onboarding',
} satisfies BuddyPickedEmailProps;
