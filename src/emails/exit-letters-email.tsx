import { EmailLayout } from './_components/email-layout';
import { EmailDetails, EmailEyebrow, EmailHeading, EmailText } from './_components/email-parts';

export interface ExitLettersEmailProps {
  name: string;
  email: string;
  company: string;
  letters: string[];
  /** "Monday 4 January". */
  lastDay: string;
}

/** The leaver's letters, as PDFs attached. Goes to their personal address too. */
export default function ExitLettersEmail({
  name,
  email,
  company,
  letters,
  lastDay,
}: ExitLettersEmailProps) {
  return (
    <EmailLayout
      preview={`Your ${letters.join(' and ').toLowerCase()} from ${company}, attached.`}
      tag="Leaving"
      reason={`You're getting this at ${email} because you left ${company} on ${lastDay}, and asked for your letters here.`}
    >
      <EmailEyebrow>Leaving</EmailEyebrow>
      <EmailHeading>Your letters from {company}</EmailHeading>
      <EmailText>
        Hi {name}, here {letters.length === 1 ? 'is your letter' : 'are your letters'}, attached as
        PDF. Keep them somewhere safe: your next employer may ask for them. Thank you for
        everything, and all the best.
      </EmailText>
      <EmailDetails
        title="Attached"
        rows={letters.map((l, i) => ({ label: `${i + 1}.`, value: `${l} (PDF)` }))}
      />
    </EmailLayout>
  );
}

ExitLettersEmail.PreviewProps = {
  name: 'Varun',
  email: 'varun.chatterjee88@gmail.com',
  company: 'Lumen Technologies Pvt Ltd',
  letters: ['Relieving letter', 'Experience letter'],
  lastDay: 'Monday 4 January',
} satisfies ExitLettersEmailProps;
