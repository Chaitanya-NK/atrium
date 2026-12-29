import { EmailLayout } from './_components/email-layout';
import {
  EmailButton,
  EmailDetails,
  EmailEyebrow,
  EmailHeading,
  EmailText,
} from './_components/email-parts';

export interface MissingDocumentsEmailProps {
  name: string;
  email: string;
  missing: string[];
  documentsUrl: string;
}

/** HR's reminder: the documents everyone needs that this person hasn't added yet. */
export default function MissingDocumentsEmail({
  name,
  email,
  missing,
  documentsUrl,
}: MissingDocumentsEmailProps) {
  return (
    <EmailLayout
      preview={`HR still needs: ${missing.join(', ')}.`}
      tag="Documents"
      reason={`You're getting this because HR asked Atrium to remind ${email}.`}
    >
      <EmailEyebrow>Documents</EmailEyebrow>
      <EmailHeading>A few documents to add</EmailHeading>
      <EmailText>
        Hi {name}, HR keeps a few documents on file for everyone, and these are still missing from
        yours. Add them on your documents page: a PDF or a photo is fine. Only you and HR can open
        them.
      </EmailText>
      <EmailDetails
        title="Still missing"
        rows={missing.map((m, i) => ({ label: `${i + 1}.`, value: m }))}
      />
      <EmailButton href={documentsUrl}>Open my documents</EmailButton>
    </EmailLayout>
  );
}

MissingDocumentsEmail.PreviewProps = {
  name: 'Rahul',
  email: 'rahul.verma@lumen.example',
  missing: ['Address proof'],
  documentsUrl: 'http://localhost:3000/documents',
} satisfies MissingDocumentsEmailProps;
