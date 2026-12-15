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
