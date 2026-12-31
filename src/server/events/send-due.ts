import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';
import { flushAfterResponse } from '@/server/notifications/flush';

/** Sends invites for new events (each once): when one is created, and by the daily job. */
export async function sendDueEvents(): Promise<number> {
  const [row] = await callFn('job_events_send', [], z.object({ sent: z.number().int() }));
  const sent = row?.sent ?? 0;
  if (sent > 0) await flushAfterResponse();
  return sent;
}
