import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';
import { flushAfterResponse } from '@/server/notifications/flush';

const Counts = z.object({
  opened: z.number().int(),
  reminded: z.number().int(),
  finished: z.number().int(),
});
export type SurveyJobCounts = z.infer<typeof Counts>;

/**
 * Opens rounds that are due (and tells people), sends reminders and closes finished rounds. Run
 * by the daily job, when a survey is scheduled and when the bell checks in. Safe to run again.
 */
export async function runSurveys(): Promise<SurveyJobCounts> {
  const [row] = await callFn('job_surveys_run', [null], Counts);
  const counts = row ?? { opened: 0, reminded: 0, finished: 0 };
  if (counts.opened + counts.reminded > 0) await flushAfterResponse();
  return counts;
}
