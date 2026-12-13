import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { TOKEN_BYTES } from './auth.constants';

/** A random, URL-safe token for cookies and email links. */
export function generateToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url');
}

/** What we store in the database instead of the token itself. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
