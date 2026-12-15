import { createHash } from 'node:crypto';
import { z } from 'zod';

/**
 * Google's OAuth 2.0 / OpenID Connect endpoints and the few steps we need from them.
 * Kept free of app imports, so it can be unit-tested on its own.
 */
export const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
const TOKEN_REQUEST_TIMEOUT_MS = 10_000;

export interface GoogleClientConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

/** PKCE: the challenge Google stores, derived from the verifier we keep in a cookie. */
export function codeChallengeFor(codeVerifier: string): string {
  return createHash('sha256').update(codeVerifier).digest('base64url');
}

/** Where to send the browser: Google's sign-in, which then calls our redirect URI back. */
export function googleAuthorizeUrl(
  config: GoogleClientConfig,
  options: { state: string; codeVerifier: string; scopes: string[] },
): URL {
  const url = new URL(GOOGLE_AUTHORIZE_URL);
  url.search = new URLSearchParams({
    response_type: 'code',
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    scope: options.scopes.join(' '),
    state: options.state,
    code_challenge: codeChallengeFor(options.codeVerifier),
    code_challenge_method: 'S256',
    // Always show the account picker: a shared computer shouldn't silently pick the last account.
    prompt: 'select_account',
  }).toString();
  return url;
}

/** Google refused the code (expired, reused, wrong verifier) or couldn't be reached. */
export class GoogleTokenError extends Error {}

const TokenResponseSchema = z.object({ id_token: z.string().min(1) });

/** Trades the one-time code (plus the PKCE verifier) for Google's ID token. */
export async function exchangeGoogleCode(
  config: GoogleClientConfig,
  code: string,
  codeVerifier: string,
): Promise<string> {
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      code_verifier: codeVerifier,
      redirect_uri: config.redirectUri,
      client_id: config.clientId,
      client_secret: config.clientSecret,
    }),
    signal: AbortSignal.timeout(TOKEN_REQUEST_TIMEOUT_MS),
  }).catch((error: unknown) => {
    throw new GoogleTokenError('Google token endpoint unreachable', { cause: error });
  });

  if (!response.ok) {
    throw new GoogleTokenError(`Google refused the code (HTTP ${response.status})`);
  }
  const parsed = TokenResponseSchema.safeParse(await response.json());
  if (!parsed.success) throw new GoogleTokenError('Google sent no ID token');
  return parsed.data.id_token;
}

const IdTokenClaimsSchema = z.object({
  iss: z.string(),
  aud: z.string(),
  exp: z.number(),
  sub: z.string().min(1),
  email: z.email(),
  email_verified: z.boolean(),
});
export type GoogleIdentity = Pick<
  z.infer<typeof IdTokenClaimsSchema>,
  'sub' | 'email' | 'email_verified'
>;

/**
 * Reads who signed in from the ID token. It came straight from Google's token endpoint over
 * TLS, in exchange for our client secret, so its signature needn't be checked again (OpenID
 * Connect Core 3.1.3.7). We still check it's from Google, for us, and not expired.
 * Throws if any of that is off.
 */
export function readGoogleIdToken(
  idToken: string,
  clientId: string,
  now = new Date(),
): GoogleIdentity {
  const payload = idToken.split('.')[1];
  if (!payload) throw new GoogleTokenError('Malformed ID token');
  const claims = IdTokenClaimsSchema.parse(
    JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')),
  );

  if (!GOOGLE_ISSUERS.includes(claims.iss)) throw new GoogleTokenError('ID token not from Google');
  if (claims.aud !== clientId) throw new GoogleTokenError('ID token is for another app');
  if (claims.exp * 1000 <= now.getTime()) throw new GoogleTokenError('ID token expired');

  return { sub: claims.sub, email: claims.email, email_verified: claims.email_verified };
}
