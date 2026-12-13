import 'server-only';
import { z } from 'zod';
import { UserStatus } from '@/shared/enums/user-status.enum';
import { callFn, execFn } from '@/server/db/call';
import { LOCKOUT_MINUTES, MAX_FAILED_LOGINS } from './auth.constants';
import { hashPassword, verifyPassword } from './password';
import { createSession, type SessionMeta } from './session';

export enum LoginFailure {
  InvalidCredentials = 'invalid_credentials',
  Locked = 'locked',
  Disabled = 'disabled',
}

export type LoginResult =
  { ok: true; token: string; expiresAt: Date } | { ok: false; reason: LoginFailure };

const LoginRowSchema = z
  .object({
    user_id: z.uuid(),
    password_hash: z.string().nullable(),
    status: z.enum(UserStatus),
    locked_until: z.date().nullable(),
  })
  .transform((row) => ({
    userId: row.user_id,
    passwordHash: row.password_hash,
    status: row.status,
    lockedUntil: row.locked_until,
  }));

/** A real hash to check against when the email doesn't exist, so both paths take the same time. */
let dummyHash: Promise<string> | null = null;
function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword('atrium-timing-equaliser');
  return dummyHash;
}

const fail = (reason: LoginFailure): LoginResult => ({ ok: false, reason });

export async function loginWithPassword(
  email: string,
  password: string,
  meta: SessionMeta,
): Promise<LoginResult> {
  const [user] = await callFn('auth_get_login', [email], LoginRowSchema);

  if (!user?.passwordHash) {
    await verifyPassword(await getDummyHash(), password);
    return fail(LoginFailure.InvalidCredentials);
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    return fail(LoginFailure.Locked);
  }

  const passwordOk = await verifyPassword(user.passwordHash, password);
  if (!passwordOk) {
    await execFn('auth_record_failed_login', [user.userId, MAX_FAILED_LOGINS, LOCKOUT_MINUTES]);
    return fail(LoginFailure.InvalidCredentials);
  }

  if (user.status !== UserStatus.Active) {
    return fail(LoginFailure.Disabled);
  }

  const session = await createSession(user.userId, meta);
  return { ok: true, ...session };
}
