import { z } from 'zod';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@/shared/constants/auth.constants';

const Time = z.union([
  z.date().transform((d) => d.toISOString()),
  z.iso.datetime({ offset: true }),
]);

export const SessionItemSchema = z.object({
  key: z.string(),
  device: z.string().nullable(),
  phone: z.boolean(),
  ip: z.string().nullable(),
  lastSeenAt: z.iso.datetime({ offset: true }),
  current: z.boolean(),
});
export type SessionItem = z.infer<typeof SessionItemSchema>;

export const SignInSchema = z.object({
  email: z.string(),
  hasPassword: z.boolean(),
  passwordChangedAt: z.iso.datetime({ offset: true }).nullable(),
  google: z.boolean(),
  sessions: z.array(SessionItemSchema),
});
export type SignIn = z.infer<typeof SignInSchema>;

// ---- What the browser sends ----

export const SavePreferencesSchema = z.object({
  theme: z.enum(['dark', 'light', 'system']),
  clock24h: z.boolean(),
  weekStart: z.union([z.literal(0), z.literal(1)]),
});
export type SavePreferencesInput = z.infer<typeof SavePreferencesSchema>;

export interface ChangePasswordMessages {
  currentRequired: string;
  passwordTooShort: string;
  passwordTooLong: string;
  mismatch: string;
}

/** Same rules in the browser (translated messages) and on the server. */
export function createChangePasswordSchema(messages: ChangePasswordMessages, hasPassword = true) {
  return z
    .object({
      current: z.string().max(PASSWORD_MAX_LENGTH),
      password: z
        .string()
        .min(PASSWORD_MIN_LENGTH, messages.passwordTooShort)
        .max(PASSWORD_MAX_LENGTH, messages.passwordTooLong),
      confirm: z.string(),
      signOutOthers: z.boolean(),
    })
    .refine((v) => !hasPassword || v.current.length > 0, {
      path: ['current'],
      message: messages.currentRequired,
    })
    .refine((v) => v.password === v.confirm, { path: ['confirm'], message: messages.mismatch });
}
export type ChangePasswordInput = z.infer<ReturnType<typeof createChangePasswordSchema>>;
export const ChangePasswordServerSchema = createChangePasswordSchema(
  {
    currentRequired: 'current',
    passwordTooShort: 'short',
    passwordTooLong: 'long',
    mismatch: 'mismatch',
  },
  false,
);

export const SignOutSchema = z.object({
  key: z
    .string()
    .regex(/^[0-9a-f]{16}$/)
    .nullable(),
});
export type SignOutInput = z.infer<typeof SignOutSchema>;

// ---- What the database returns ----

export const SignInRowSchema = z.object({
  has_password: z.boolean(),
  password_changed_at: Time.nullable(),
  google: z.boolean(),
  email: z.string(),
});

export const SessionRowSchema = z.object({
  key: z.string(),
  user_agent: z.string().nullable(),
  ip: z.string().nullable(),
  created_at: Time,
  last_seen_at: Time,
  current: z.boolean(),
});
