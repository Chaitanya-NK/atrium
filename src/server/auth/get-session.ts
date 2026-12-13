import 'server-only';
import { cache } from 'react';
import { readSessionCookie } from './cookies';
import { validateSessionToken, type Session } from './session';

/** The current user's session, or null. Runs at most once per request. */
export const getSession = cache(async (): Promise<Session | null> => {
  const token = await readSessionCookie();
  return token ? validateSessionToken(token) : null;
});
