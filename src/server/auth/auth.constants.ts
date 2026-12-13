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
