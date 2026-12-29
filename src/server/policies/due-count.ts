import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';

/** How many policies the user still has to confirm: the sidebar's count. */
export async function policiesDueCount(userId: string): Promise<number> {
  const [row] = await callFn('policies_due_count', [userId], z.object({ due: z.number().int() }));
  return row?.due ?? 0;
}
