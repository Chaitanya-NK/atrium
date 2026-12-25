import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

/** A joiner whose start date is still ahead sees only their welcome page. */
export async function isWelcomeOnly(userId: string): Promise<boolean> {
  const [row] = await callFn(
    'onboarding_welcome_only',
    [userId, todayIn(APP_TIME_ZONE)],
    z.object({ welcome_only: z.boolean() }),
  );
  return row?.welcome_only ?? false;
}
