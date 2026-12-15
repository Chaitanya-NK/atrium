'use server';

import { after } from 'next/server';
import {
  requestPasswordReset,
  resetPassword,
  sendPasswordChangedEmail,
} from '@/server/auth/password-reset';
import { getRequestMeta } from '@/server/http/request-meta';
import type { ActionResult } from '@/shared/types/api.types';
import {
  createForgotPasswordSchema,
  createResetPasswordSchema,
  type ForgotPasswordInput,
  type ResetPasswordInput,
} from '../schemas/password-reset.schema';

// Nobody is signed in on these pages, so these are plain actions, not createAction ones.

const forgotSchema = createForgotPasswordSchema({
  emailRequired: 'emailRequired',
  emailInvalid: 'emailInvalid',
});

const resetSchema = createResetPasswordSchema({
  passwordTooShort: 'passwordTooShort',
  passwordTooLong: 'passwordTooLong',
  mismatch: 'mismatch',
});

export async function requestPasswordResetAction(
  input: ForgotPasswordInput,
): Promise<ActionResult<undefined, 'invalid_input'>> {
  const parsed = forgotSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: 'invalid_input' };

  const meta = await getRequestMeta();
  // After the response: the reply is the same, and just as fast, whether or not the account exists.
  after(() =>
    requestPasswordReset(parsed.data.email, meta).catch((error: unknown) => {
      console.error('Password reset request failed', error);
    }),
  );
  return { ok: true, data: undefined };
}

export async function resetPasswordAction(
  input: ResetPasswordInput,
): Promise<ActionResult<undefined, 'invalid_input' | 'invalid_token'>> {
  const parsed = resetSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: 'invalid_input' };

  const result = await resetPassword(parsed.data.token, parsed.data.password);
  if (!result.ok) return result;

  const meta = await getRequestMeta();
  after(() =>
    sendPasswordChangedEmail(result.person, meta).catch((error: unknown) => {
      console.error('Password changed email failed', error);
    }),
  );
  return { ok: true, data: undefined };
}
