import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';
import { flushAfterResponse } from '@/server/notifications/flush';
import { storage } from '@/server/storage/s3';

/**
 * Daily: concerns past a deadline go to the CEO, and evidence uploads that never finished are
 * removed from storage. Safe to run again.
 */
export async function runConcernsJob(): Promise<number> {
  const [row] = await callFn(
    'job_concerns_run',
    [null],
    z.object({ escalated: z.number().int(), dropped_keys: z.array(z.string()) }),
  );
  if (!row) return 0;
  if (row.dropped_keys.length > 0) await storage.remove(row.dropped_keys);
  if (row.escalated > 0) await flushAfterResponse();
  return row.escalated + row.dropped_keys.length;
}
