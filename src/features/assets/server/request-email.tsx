import 'server-only';
import { env } from '@/config/env';
import AssetRequestEmail from '@/emails/asset-request-email';
import { sendEmail } from '@/server/email/send-email';
import { ROUTES } from '@/shared/constants/routes';
import { firstName } from '@/shared/utils/string.utils';
import { AssetsTab } from '../enums/assets.enums';

interface RequestEmailInput {
  requester: string;
  kind: 'new' | 'problem';
  subject: string;
  details: string;
  reason: string | null;
  notify: { email: string; name: string }[];
}

/**
 * Tells each IT person about a new request. The request is already saved: a failed email is
 * logged and doesn't undo it (IT still sees it on the Requests tab).
 */
export async function emailItAboutRequest(input: RequestEmailInput): Promise<void> {
  const requestsUrl = `${env.ATRIUM_APP_URL}${ROUTES.assets}?tab=${AssetsTab.Requests}`;
  const title =
    input.kind === 'new'
      ? `${input.requester} is asking for: ${input.subject}`
      : `${input.requester} reported a problem: ${input.subject}`;
  await Promise.all(
    input.notify.map(async (person) => {
      try {
        await sendEmail({
          kind: 'approval',
          to: person.email,
          subject: title,
          body: (
            <AssetRequestEmail
              name={firstName(person.name)}
              email={person.email}
              requester={input.requester}
              kind={input.kind}
              subject={input.subject}
              details={input.details}
              reason={input.reason}
              requestsUrl={requestsUrl}
            />
          ),
        });
      } catch (error) {
        console.error(`Asset request email to ${person.email} failed`, error);
      }
    }),
  );
}
