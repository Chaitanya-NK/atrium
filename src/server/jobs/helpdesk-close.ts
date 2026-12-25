import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';

/** Closes tickets resolved more than 7 days ago. Safe to run again. Returns how many closed. */
export async function runCloseResolvedTickets(now = new Date()): Promise<number> {
  const [row] = await callFn(
    'job_close_resolved_tickets',
    [now],
    z.object({ closed: z.number().int() }),
  );
  return row?.closed ?? 0;
}
