import 'server-only';
import { z } from 'zod';
import { callFn, execFn } from '@/server/db/call';
import { LOCKOUT_MINUTES, MAX_FAILED_LOGINS } from './auth.constants';
import { verifyPassword } from './password';

const LoginRowSchema = z.object({
  password_hash: z.string().nullable(),
  locked_until: z.date().nullable(),
  user_id: z.uuid(),
});

export type CurrentPasswordCheck = 'ok' | 'wrong' | 'locked' | 'none';

/**
 * "Current password" in My settings. Wrong guesses count towards the same lockout as the sign-in
 * page, so a borrowed laptop can't be used to try passwords.
 */
export async function checkCurrentPassword(
  email: string,
  password: string,
): Promise<CurrentPasswordCheck> {
  const [row] = await callFn('auth_get_login', [email], LoginRowSchema);
  if (!row?.password_hash) return 'none';
  if (row.locked_until && row.locked_until > new Date()) return 'locked';
  if (await verifyPassword(row.password_hash, password)) return 'ok';
  await execFn('auth_record_failed_login', [row.user_id, MAX_FAILED_LOGINS, LOCKOUT_MINUTES]);
  return 'wrong';
}
