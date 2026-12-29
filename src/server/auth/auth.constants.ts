/** OWASP minimum for Argon2id: 19 MiB memory, 2 passes, 1 thread. */
export const ARGON2_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
} as const;

/** Random bytes in a session or one-time token (256 bits). */
export const TOKEN_BYTES = 32;

export const SESSION_TTL_DAYS = 30;
export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;

const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const SESSION_TTL_MS = SESSION_TTL_DAYS * MS_PER_DAY;
export const SESSION_COOKIE_NAME = 'atrium_session';

/** Reset emails one account can trigger per hour. Stops someone flooding a person's inbox. */
export const RESET_MAX_PER_HOUR = 3;

// ---- Google sign-in ----

/** Where Google sends people back. Must match the redirect URI in the Google Cloud console. */
export const GOOGLE_CALLBACK_PATH = '/api/auth/google/callback';
/** Who you are and your email: nothing else from Google. */
export const GOOGLE_SCOPES = ['openid', 'email', 'profile'];
/** The round trip to Google must finish within this, or it starts over. */
export const GOOGLE_FLOW_MAX_AGE_SECONDS = 10 * 60;
/** Set when the round trip links Google to the signed-in account (My settings). */
export const GOOGLE_LINK_COOKIE = 'atrium_google_link';
export const GOOGLE_STATE_COOKIE = 'atrium_google_state';
export const GOOGLE_VERIFIER_COOKIE = 'atrium_google_verifier';
/** The invite being accepted, kept across the round trip to Google. Same lifetime as the two above. */
export const GOOGLE_INVITE_COOKIE = 'atrium_google_invite';
