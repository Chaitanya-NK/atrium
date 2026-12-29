import 'server-only';
import { cookies } from 'next/headers';
import { env } from '@/config/env';
import {
  GOOGLE_FLOW_MAX_AGE_SECONDS,
  GOOGLE_INVITE_COOKIE,
  GOOGLE_LINK_COOKIE,
  GOOGLE_STATE_COOKIE,
  GOOGLE_VERIFIER_COOKIE,
  SESSION_COOKIE_NAME,
} from './auth.constants';

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
}

export async function readSessionCookie(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE_NAME)?.value ?? null;
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

/**
 * The values that must survive the round trip to Google. httpOnly, and sameSite lax:
 * Google sends the browser back with a top-level GET, which lax cookies do travel with.
 * inviteToken: set when the round trip accepts an invite, cleared for a plain sign-in.
 * link: set when a signed-in person links Google from My settings.
 */
export async function setGoogleFlowCookies(
  state: string,
  codeVerifier: string,
  inviteToken: string | null = null,
  link = false,
): Promise<void> {
  const store = await cookies();
  const options = {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: GOOGLE_FLOW_MAX_AGE_SECONDS,
  };
  store.set(GOOGLE_STATE_COOKIE, state, options);
  store.set(GOOGLE_VERIFIER_COOKIE, codeVerifier, options);
  if (inviteToken) store.set(GOOGLE_INVITE_COOKIE, inviteToken, options);
  else store.delete(GOOGLE_INVITE_COOKIE);
  if (link) store.set(GOOGLE_LINK_COOKIE, '1', options);
  else store.delete(GOOGLE_LINK_COOKIE);
}

/** Reads and deletes them: each round trip is used once. */
export async function takeGoogleFlowCookies(): Promise<{
  state: string | null;
  codeVerifier: string | null;
  inviteToken: string | null;
  link: boolean;
}> {
  const store = await cookies();
  const state = store.get(GOOGLE_STATE_COOKIE)?.value ?? null;
  const codeVerifier = store.get(GOOGLE_VERIFIER_COOKIE)?.value ?? null;
  const inviteToken = store.get(GOOGLE_INVITE_COOKIE)?.value ?? null;
  const link = store.get(GOOGLE_LINK_COOKIE)?.value === '1';
  store.delete(GOOGLE_STATE_COOKIE);
  store.delete(GOOGLE_VERIFIER_COOKIE);
  store.delete(GOOGLE_INVITE_COOKIE);
  store.delete(GOOGLE_LINK_COOKIE);
  return { state, codeVerifier, inviteToken, link };
}
