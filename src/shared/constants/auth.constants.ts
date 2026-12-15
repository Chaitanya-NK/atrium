export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;

/**
 * New passwords: length is what makes them strong, so there are no "one digit, one symbol"
 * rules (NIST SP 800-63B). The maximum only keeps hashing cheap.
 */
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

/** How long a password reset link works. */
export const RESET_LINK_TTL_MINUTES = 30;

/** How long an invite link works. HR can send a new one at any time. */
export const INVITE_TTL_DAYS = 7;

/** What a link token looks like (32 random bytes, base64url). Anything else is refused unread. */
export const LINK_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
