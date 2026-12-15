import { z } from 'zod';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@/shared/constants/auth.constants';

export interface ForgotPasswordMessages {
  emailRequired: string;
  emailInvalid: string;
}

/** Same rules in the browser (translated messages) and on the server (codes). */
export function createForgotPasswordSchema(messages: ForgotPasswordMessages) {
  return z.object({
    email: z.string().trim().min(1, messages.emailRequired).pipe(z.email(messages.emailInvalid)),
  });
}
export type ForgotPasswordInput = z.infer<ReturnType<typeof createForgotPasswordSchema>>;

export interface ResetPasswordMessages {
  passwordTooShort: string;
  passwordTooLong: string;
  mismatch: string;
}

export function createResetPasswordSchema(messages: ResetPasswordMessages) {
  return z
    .object({
      token: z.string().min(1),
      password: z
        .string()
        .min(PASSWORD_MIN_LENGTH, messages.passwordTooShort)
        .max(PASSWORD_MAX_LENGTH, messages.passwordTooLong),
      confirm: z.string(),
    })
    .refine((v) => v.password === v.confirm, { path: ['confirm'], message: messages.mismatch });
}
export type ResetPasswordInput = z.infer<ReturnType<typeof createResetPasswordSchema>>;
