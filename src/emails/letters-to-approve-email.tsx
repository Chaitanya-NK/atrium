import { EmailLayout } from './_components/email-layout';
import {
  EmailButton,
  EmailDetails,
  EmailEyebrow,
  EmailHeading,
  EmailText,
} from './_components/email-parts';

export interface LettersToApproveEmailProps {
  name: string;
  email: string;
  people: { name: string; when: string; missing: number; url: string }[];
}

/** HR's daily nudge: leavers whose letters aren't approved yet. */
export default function LettersToApproveEmail({ name, email, people }: LettersToApproveEmailProps) {
  const first = people[0];
  return (
    <EmailLayout
      preview={`Letters to approve for ${people.map((p) => p.name).join(', ')}.`}
      tag="Leaving"
      reason={`You're getting this at ${email} because you can approve leavers' letters in Atrium.`}
    >
      <EmailEyebrow>Leaving</EmailEyebrow>
      <EmailHeading>Letters waiting for you</EmailHeading>
      <EmailText>
        Hi {name}, approved letters go out by themselves on the last working day. These still need a
        look.
      </EmailText>
      <EmailDetails
        title="To approve"
        rows={people.map((p) => ({
          label: p.name,
          value: `${p.missing === 1 ? '1 letter' : `${p.missing} letters`} · ${p.when}`,
        }))}
      />
      {first ? (
        <EmailButton href={first.url}>Review {first.name}&apos;s letters</EmailButton>
      ) : null}
    </EmailLayout>
  );
}

LettersToApproveEmail.PreviewProps = {
  name: 'Ananya',
  email: 'ananya.sharma@lumen.example',
  people: [
    {
      name: 'Varun Chatterjee',
      when: 'last day Monday 4 January',
      missing: 1,
      url: 'http://localhost:3000/employees/00000000-0000-0000-0000-000000000000',
    },
  ],
} satisfies LettersToApproveEmailProps;
