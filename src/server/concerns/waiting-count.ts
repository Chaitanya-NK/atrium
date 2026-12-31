import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';

/** Concerns waiting to be acknowledged by this handler: the sidebar's count. 0 for everyone else. */
export async function concernsWaitingCount(userId: string): Promise<number> {
  const [row] = await callFn(
    'rc_inbox_counts',
    [userId],
    z.object({ waiting: z.number().int() }).loose(),
  );
  return row?.waiting ?? 0;
}
