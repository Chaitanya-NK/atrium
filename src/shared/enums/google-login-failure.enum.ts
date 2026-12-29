/** Why "Continue with Google" didn't sign someone in. Sent back to /login as ?error=… */
export enum GoogleLoginFailure {
  /** Google's account has no matching Atrium account (no self-signup). */
  NoAccount = 'google_no_account',
  Disabled = 'google_disabled',
  /** Google says the address isn't verified, so it can't prove who this is. */
  Unverified = 'google_unverified',
  /** This Atrium account is already linked to a different Google account. */
  Mismatch = 'google_mismatch',
  /** They turned Google sign-in off in My settings. */
  Off = 'google_off',
  /** Google sign-in isn't set up on this server (no client id/secret). */
  Unavailable = 'google_unavailable',
  /** Anything else: expired round trip, tampered state, Google error. */
  Failed = 'google_failed',
}
