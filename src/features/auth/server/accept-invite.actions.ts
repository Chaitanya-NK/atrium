'use server';

import { setSessionCookie } from '@/server/auth/cookies';
import { acceptInviteWithPassword } from '@/server/auth/invite';
import { getRequestMeta } from '@/server/http/request-meta';
import type { ActionResult } from '@/shared/types/api.types';
import { createAcceptInviteSchema, type AcceptInviteInput } from '../schemas/accept-invite.schema';

// Nobody is signed in yet, so this is a plain action, not a createAction one.

const schema = createAcceptInviteSchema({
  passwordTooShort: 'passwordTooShort',
  passwordTooLong: 'passwordTooLong',
  mismatch: 'mismatch',
});

/** Sets the first password, activates the account and signs the new joiner in. */
export async function acceptInviteAction(
  input: AcceptInviteInput,
): Promise<ActionResult<undefined, 'invalid_input' | 'invalid_token'>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, code: 'invalid_input' };

  const result = await acceptInviteWithPassword(
    parsed.data.token,
    parsed.data.password,
    await getRequestMeta(),
  );
  if (!result.ok) return result;

  await setSessionCookie(result.token, result.expiresAt);
  return { ok: true, data: undefined };
}
