import 'server-only';
import { z } from 'zod';
import { env } from '@/config/env';
import PasswordChangedEmail from '@/emails/password-changed-email';
import PasswordResetEmail from '@/emails/password-reset-email';
import { callFn } from '@/server/db/call';
import { DbErrorCode, dbError } from '@/server/db/pg-errors';
import { sendEmail } from '@/server/email/send-email';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { RESET_LINK_TTL_MINUTES } from '@/shared/constants/auth.constants';
import { ROUTES } from '@/shared/constants/routes';
import { formatDateTimeLong } from '@/shared/utils/date.utils';
import { firstName } from '@/shared/utils/string.utils';
import { describeUserAgent } from '@/shared/utils/user-agent.utils';
import { RESET_MAX_PER_HOUR } from './auth.constants';
import { hashPassword } from './password';
import type { SessionMeta } from './session';
import { generateToken, hashToken } from './tokens';

const ResetRequestRowSchema = z.object({
  user_id: z.uuid(),
  name: z.string(),
  email: z.email(),
  expires_at: z.date(),
});

const ResetCheckRowSchema = z.object({ email: z.email(), expires_at: z.date() });

const ResetDoneRowSchema = z.object({ user_id: z.uuid(), name: z.string(), email: z.email() });

const appUrl = (path: string) => `${env.ATRIUM_APP_URL}${path}`;

/**
 * Emails a reset link if this email belongs to an active account (and it hasn't asked too
 * often). Says nothing either way: the caller runs it after the response, so the reply can't
 * reveal whether an account exists.
 */
export async function requestPasswordReset(email: string, meta: SessionMeta): Promise<void> {
  const token = generateToken();
  const [person] = await callFn(
    'auth_request_password_reset',
    [email, hashToken(token), RESET_LINK_TTL_MINUTES, RESET_MAX_PER_HOUR],
    ResetRequestRowSchema,
  );
  if (!person) return;

  await sendEmail({
    to: person.email,
    subject: 'Reset your Atrium password',
    body: (
      <PasswordResetEmail
        name={firstName(person.name)}
        email={person.email}
        resetUrl={appUrl(`${ROUTES.resetPassword}?token=${token}`)}
        expiresInMinutes={RESET_LINK_TTL_MINUTES}
        expiresAt={formatDateTimeLong(person.expires_at, APP_TIME_ZONE)}
        requestedAt={formatDateTimeLong(new Date(), APP_TIME_ZONE)}
        device={describeUserAgent(meta.userAgent)}
        ipAddress={meta.ip}
      />
    ),
  });
}

/** Is this link still usable? Shown before the person types a new password. */
export async function checkPasswordReset(token: string): Promise<{ email: string } | null> {
  const [row] = await callFn('auth_check_password_reset', [hashToken(token)], ResetCheckRowSchema);
  return row ? { email: row.email } : null;
}

export type ResetPasswordResult =
  { ok: true; person: z.infer<typeof ResetDoneRowSchema> } | { ok: false; code: 'invalid_token' };

/** Sets the new password, burns the link and signs the person out everywhere. */
export async function resetPassword(token: string, password: string): Promise<ResetPasswordResult> {
  const passwordHash = await hashPassword(password);
  try {
    const [person] = await callFn(
      'auth_reset_password',
      [hashToken(token), passwordHash],
      ResetDoneRowSchema,
    );
    if (!person) throw new Error('auth_reset_password returned no row');
    return { ok: true, person };
  } catch (error) {
    const known = dbError(error);
    if (known?.code === DbErrorCode.RuleViolation && known.message === 'invalid_token') {
      return { ok: false, code: 'invalid_token' };
    }
    throw error;
  }
}

/** Tells the owner their password changed, with a way back in if it wasn't them. */
export async function sendPasswordChangedEmail(
  person: { name: string; email: string },
  meta: SessionMeta,
): Promise<void> {
  await sendEmail({
    to: person.email,
    subject: 'Your Atrium password was changed',
    body: (
      <PasswordChangedEmail
        name={firstName(person.name)}
        email={person.email}
        changedAt={formatDateTimeLong(new Date(), APP_TIME_ZONE)}
        device={describeUserAgent(meta.userAgent)}
        ipAddress={meta.ip}
        resetUrl={appUrl(ROUTES.forgotPassword)}
      />
    ),
  });
}
