import 'server-only';
import { headers } from 'next/headers';
import type { SessionMeta } from '@/server/auth/session';

/** Who's asking: IP (first hop of x-forwarded-for) and browser. For sessions and security emails. */
export async function getRequestMeta(): Promise<SessionMeta> {
  const requestHeaders = await headers();
  return {
    ip: requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
    userAgent: requestHeaders.get('user-agent'),
  };
}
