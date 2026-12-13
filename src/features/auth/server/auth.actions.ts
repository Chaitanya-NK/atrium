'use server';

import { headers } from 'next/headers';
import { setSessionCookie, clearSessionCookie, readSessionCookie } from '@/server/auth/cookies';
import { loginWithPassword } from '@/server/auth/login';
import type { LoginFailure } from '@/shared/enums/login-failure.enum';
import type { ActionResult } from '@/shared/types/api.types';
import { createLoginSchema, type LoginInput } from '../schemas/login.schema';
import { invalidateSession } from '@/server/auth/session';

const serverSchema = createLoginSchema({
  emailRequired: 'emailRequired',
  emailInvalid: 'emailInvalid',
  passwordRequired: 'passwordRequired',
});

export type LoginActionCode = LoginFailure | 'invalid_input';

export async function loginAction(
  input: LoginInput,
): Promise<ActionResult<undefined, LoginActionCode>> {
  const parsed = serverSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: 'invalid_input' };

  const requestHeaders = await headers();
  const result = await loginWithPassword(parsed.data.email, parsed.data.password, {
    ip: requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
    userAgent: requestHeaders.get('user-agent'),
  });

  if (!result.ok) return { ok: false, code: result.reason };

  await setSessionCookie(result.token, result.expiresAt);
  return { ok: true, data: undefined };
}

export async function logoutAction(): Promise<ActionResult> {
  const token = await readSessionCookie();
  if (token) await invalidateSession(token);
  await clearSessionCookie();
  return { ok: true, data: undefined };
}
