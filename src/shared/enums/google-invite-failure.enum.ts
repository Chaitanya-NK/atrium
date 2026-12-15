/** Why accepting an invite with Google didn't work. Sent back to /accept-invite as ?error=… */
export enum GoogleInviteFailure {
  /** Google says the address isn't verified, so it can't prove who this is. */
  Unverified = 'google_unverified',
  /** The Google account isn't the invited work email. */
  EmailMismatch = 'google_email_mismatch',
  /** That Google account already signs someone else in. */
  AccountTaken = 'google_account_taken',
  /** Google sign-in isn't set up on this server (no client id/secret). */
  Unavailable = 'google_unavailable',
  /** Anything else: expired round trip, tampered state, Google error. */
  Failed = 'google_failed',
}
