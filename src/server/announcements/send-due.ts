import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';
import { flushAfterResponse } from '@/server/notifications/flush';

/**
 * Sends announcements whose time has come (each once). Called when one is published, by the
 * daily job, and on the bell's check every minute, so a scheduled one goes out within a minute.
 */
export async function sendDueAnnouncements(): Promise<number> {
  const [row] = await callFn('job_announcements_send', [], z.object({ sent: z.number().int() }));
  const sent = row?.sent ?? 0;
  if (sent > 0) await flushAfterResponse();
  return sent;
}
