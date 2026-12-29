import 'server-only';
import { env } from '@/config/env';
import MissingDocumentsEmail from '@/emails/missing-documents-email';
import { sendEmail } from '@/server/email/send-email';
import { ROUTES } from '@/shared/constants/routes';
import { firstName } from '@/shared/utils/string.utils';

/** The reminder is already claimed: a failure is logged, and HR can remind again tomorrow. */
export async function emailMissingDocuments(row: {
  name: string;
  email: string;
  missing: string[];
}): Promise<void> {
  try {
    await sendEmail({
      kind: 'reminder',
      to: row.email,
      subject:
        row.missing.length === 1
          ? `HR needs your ${row.missing[0]}`
          : `HR needs ${row.missing.length} documents from you`,
      body: (
        <MissingDocumentsEmail
          name={firstName(row.name)}
          email={row.email}
          missing={row.missing}
          documentsUrl={`${env.ATRIUM_APP_URL}${ROUTES.myDocuments}`}
        />
      ),
    });
  } catch (error) {
    console.error('Missing-documents reminder failed', error);
  }
}
