import 'server-only';
import { flushAfterResponse } from '@/server/notifications/flush';
import { z } from 'zod';
import { callFn, execFn } from '@/server/db/call';
import { SESSION_TTL_MS } from './auth.constants';
import { generateToken, hashToken } from './tokens';
import { RoleKey } from '@/shared/enums/role-key.enum';

const SessionRowSchema = z
  .object({
    session_id: z.string(),
    user_id: z.uuid(),
    expires_at: z.date(),
    email: z.email(),
    name: z.string(),
    roles: z.array(z.enum(RoleKey)),
  })
  .transform((row) => ({
    /** The stored id (a hash of the cookie): which of the person's sessions this is. */
    sessionId: row.session_id,
    userId: row.user_id,
    email: row.email,
    name: row.name,
    roles: row.roles,
    expiresAt: row.expires_at,
  }));

export type Session = z.infer<typeof SessionRowSchema>;

export interface SessionMeta {
  ip: string | null;
  userAgent: string | null;
}

/** Creates a session and returns the raw token for the cookie. Only its hash is stored. */
export async function createSession(
  userId: string,
  meta: SessionMeta,
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await execFn('auth_create_session', [
    hashToken(token),
    userId,
    expiresAt,
    meta.ip,
    meta.userAgent,
  ]);
  // A sign-in from a new device queues a security email.
  await flushAfterResponse();
  return { token, expiresAt };
}

export async function validateSessionToken(token: string): Promise<Session | null> {
  const [session] = await callFn('auth_get_session', [hashToken(token)], SessionRowSchema);
  return session ?? null;
}

export async function invalidateSession(token: string): Promise<void> {
  await execFn('auth_delete_session', [hashToken(token)]);
}
