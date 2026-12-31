import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';

/** Tells owners about knowledge base entries due for review (each once). Daily. */
export async function runKnowledgeReviews(): Promise<number> {
  const [row] = await callFn('job_kb_reviews', [null], z.object({ told: z.number().int() }));
  return row?.told ?? 0;
}
