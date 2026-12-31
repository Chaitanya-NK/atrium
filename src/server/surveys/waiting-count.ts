import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';

/** How many open surveys are waiting on the user: the sidebar's count. */
export async function surveysWaitingCount(userId: string): Promise<number> {
  const [row] = await callFn('sv_waiting_count', [userId], z.object({ waiting: z.number().int() }));
  return row?.waiting ?? 0;
}
