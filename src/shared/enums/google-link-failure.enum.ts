/** Why linking Google in My settings didn't work. Sent back to /settings as ?google=… */
export enum GoogleLinkFailure {
  Unavailable = 'google_unavailable',
  Failed = 'google_failed',
  Unverified = 'google_unverified',
  /** The Google account isn't the work email. */
  EmailMismatch = 'google_email_mismatch',
  /** That Google account already signs someone else in. */
  AccountTaken = 'google_account_taken',
}

/** ?google=linked: it worked. */
export const GOOGLE_LINKED = 'linked';
