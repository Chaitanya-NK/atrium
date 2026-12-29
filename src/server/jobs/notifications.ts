import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';
import { flushNotificationEmails } from '@/server/notifications/flush';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

/** Anything the day's changes left in the email queue. */
export const runNotificationEmails = () => flushNotificationEmails();

/** Old notifications go after 90 days. */
export async function runNotificationsPurge(): Promise<number> {
  const [row] = await callFn(
    'job_notifications_purge',
    [todayIn(APP_TIME_ZONE)],
    z.object({ deleted: z.number().int() }),
  );
  return row?.deleted ?? 0;
}
