import 'server-only';
import { env } from '@/config/env';
import PolicyReminderEmail from '@/emails/policy-reminder-email';
import { emailDayLong } from '@/server/email/email-dates';
import { sendEmail } from '@/server/email/send-email';
import { ROUTES } from '@/shared/constants/routes';
import { firstName } from '@/shared/utils/string.utils';

interface ReminderRow {
  name: string;
  email: string;
  title: string;
  version: number;
  confirm_by: string | null;
}

/** One email each; a failure is logged and the rest still go. */
export async function emailPolicyReminders(rows: readonly ReminderRow[], policyId: string) {
  for (const row of rows) {
    try {
      await sendEmail({
        kind: 'reminder',
        to: row.email,
        subject: `Please read and confirm: ${row.title}`,
        body: (
          <PolicyReminderEmail
            name={firstName(row.name)}
            email={row.email}
            title={row.title}
            version={row.version}
            confirmBy={row.confirm_by ? emailDayLong(row.confirm_by) : null}
            policyUrl={`${env.ATRIUM_APP_URL}${ROUTES.policy(policyId)}`}
          />
        ),
      });
    } catch (error) {
      console.error('Policy reminder failed', error);
    }
  }
}
