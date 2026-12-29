import 'server-only';
import { z } from 'zod';
import { env } from '@/config/env';
import { getSecrets } from '@/config/secrets';
import { callFn, execFn } from '@/server/db/call';
import { DbErrorCode, dbError } from '@/server/db/pg-errors';
import { GoogleInviteFailure } from '@/shared/enums/google-invite-failure.enum';
import { GoogleLinkFailure } from '@/shared/enums/google-link-failure.enum';
import { GoogleLoginFailure } from '@/shared/enums/google-login-failure.enum';
import { UserStatus } from '@/shared/enums/user-status.enum';
import { GOOGLE_CALLBACK_PATH, GOOGLE_SCOPES } from './auth.constants';
import {
  exchangeGoogleCode,
  googleAuthorizeUrl,
  readGoogleIdToken,
  GoogleTokenError,
  type GoogleClientConfig,
  type GoogleIdentity,
} from './google-oauth';
import { createSession, type SessionMeta } from './session';
import { generateToken, hashToken } from './tokens';

const GoogleLoginRowSchema = z.object({
  user_id: z.uuid(),
  status: z.enum(UserStatus),
  linked: z.boolean(),
});

const AcceptedRowSchema = z.object({ user_id: z.uuid() });

async function googleConfig(): Promise<GoogleClientConfig | null> {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = await getSecrets();
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) return null;
  return {
    clientId: GOOGLE_CLIENT_ID,
    clientSecret: GOOGLE_CLIENT_SECRET,
    redirectUri: `${env.ATRIUM_APP_URL}${GOOGLE_CALLBACK_PATH}`,
  };
}

export interface GoogleStart {
  url: URL;
  /** Must come back unchanged from Google: proves the callback answers our own request. */
  state: string;
  /** PKCE: proves the code is redeemed by whoever started the flow. */
  codeVerifier: string;
}

/** Where to send the browser to sign in with Google. null when Google isn't configured. */
export async function startGoogleSignIn(): Promise<GoogleStart | null> {
  const config = await googleConfig();
  if (!config) return null;
  // Both are random 256-bit values, made the same way as session tokens.
  const state = generateToken();
  const codeVerifier = generateToken();
  const url = googleAuthorizeUrl(config, { state, codeVerifier, scopes: GOOGLE_SCOPES });
  return { url, state, codeVerifier };
}

export type GoogleSignInResult =
  { ok: true; token: string; expiresAt: Date } | { ok: false; reason: GoogleLoginFailure };

const fail = (reason: GoogleLoginFailure): GoogleSignInResult => ({ ok: false, reason });

/** Trades Google's code for who this is. null when the code is no good or Google fails. */
async function claimsFor(
  config: GoogleClientConfig,
  code: string,
  codeVerifier: string,
): Promise<GoogleIdentity | null> {
  try {
    const idToken = await exchangeGoogleCode(config, code, codeVerifier);
    return readGoogleIdToken(idToken, config.clientId);
  } catch (error) {
    // A reused or expired code is a normal failure; anything else is worth a log line.
    if (!(error instanceof GoogleTokenError)) console.error('Google sign-in failed', error);
    else console.warn(`Google sign-in refused: ${error.message}`);
    return null;
  }
}

/** Trades Google's code for who this is, finds their Atrium account and starts a session. */
export async function finishGoogleSignIn(
  code: string,
  codeVerifier: string,
  meta: SessionMeta,
): Promise<GoogleSignInResult> {
  const config = await googleConfig();
  if (!config) return fail(GoogleLoginFailure.Unavailable);

  const claims = await claimsFor(config, code, codeVerifier);
  if (!claims) return fail(GoogleLoginFailure.Failed);
  if (!claims.email_verified) return fail(GoogleLoginFailure.Unverified);

  let row: z.infer<typeof GoogleLoginRowSchema> | undefined;
  try {
    [row] = await callFn('auth_google_login', [claims.sub, claims.email], GoogleLoginRowSchema);
  } catch (error) {
    const known = dbError(error);
    if (known?.code === DbErrorCode.RuleViolation && known.message === 'google_account_mismatch') {
      return fail(GoogleLoginFailure.Mismatch);
    }
    if (known?.code === DbErrorCode.RuleViolation && known.message === 'google_off') {
      return fail(GoogleLoginFailure.Off);
    }
    throw error;
  }

  if (!row) return fail(GoogleLoginFailure.NoAccount);
  if (row.status !== UserStatus.Active) return fail(GoogleLoginFailure.Disabled);

  return { ok: true, ...(await createSession(row.user_id, meta)) };
}

export type GoogleInviteResult =
  | { ok: true; token: string; expiresAt: Date }
  | { ok: false; reason: GoogleInviteFailure | 'invalid_token' };

const INVITE_RULES: Partial<Record<string, GoogleInviteFailure | 'invalid_token'>> = {
  invalid_token: 'invalid_token',
  google_email_mismatch: GoogleInviteFailure.EmailMismatch,
  google_account_taken: GoogleInviteFailure.AccountTaken,
};

/**
 * Accepts an invite with Google: the Google account must be the invited work email. Links it,
 * activates the account and starts a session.
 */
export async function finishGoogleInvite(
  code: string,
  codeVerifier: string,
  inviteToken: string,
  meta: SessionMeta,
): Promise<GoogleInviteResult> {
  const config = await googleConfig();
  if (!config) return { ok: false, reason: GoogleInviteFailure.Unavailable };

  const claims = await claimsFor(config, code, codeVerifier);
  if (!claims) return { ok: false, reason: GoogleInviteFailure.Failed };
  if (!claims.email_verified) return { ok: false, reason: GoogleInviteFailure.Unverified };

  let userId: string;
  try {
    const [row] = await callFn(
      'auth_accept_invite_google',
      [hashToken(inviteToken), claims.sub, claims.email],
      AcceptedRowSchema,
    );
    if (!row) throw new Error('auth_accept_invite_google returned no row');
    userId = row.user_id;
  } catch (error) {
    const known = dbError(error);
    const reason = known?.code === DbErrorCode.RuleViolation ? INVITE_RULES[known.message] : null;
    if (reason) return { ok: false, reason };
    throw error;
  }
  return { ok: true, ...(await createSession(userId, meta)) };
}

const LINK_RULES: Partial<Record<string, GoogleLinkFailure>> = {
  google_email_mismatch: GoogleLinkFailure.EmailMismatch,
  google_account_taken: GoogleLinkFailure.AccountTaken,
};

/** Links Google to the signed-in account (My settings): it must be their work email. */
export async function finishGoogleLink(
  code: string,
  codeVerifier: string,
  userId: string,
): Promise<{ ok: true } | { ok: false; reason: GoogleLinkFailure }> {
  const config = await googleConfig();
  if (!config) return { ok: false, reason: GoogleLinkFailure.Unavailable };

  const claims = await claimsFor(config, code, codeVerifier);
  if (!claims) return { ok: false, reason: GoogleLinkFailure.Failed };
  if (!claims.email_verified) return { ok: false, reason: GoogleLinkFailure.Unverified };

  try {
    await execFn('my_google_link', [userId, claims.sub, claims.email]);
    return { ok: true };
  } catch (error) {
    const known = dbError(error);
    const reason = known?.code === DbErrorCode.RuleViolation ? LINK_RULES[known.message] : null;
    if (reason) return { ok: false, reason };
    throw error;
  }
}
