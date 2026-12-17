import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

const LeftRowSchema = z.object({
  employee_id: z.uuid(),
  name: z.string(),
  last_working_day: z.iso.date(),
});

export interface OffboardingRunRow {
  employeeId: string;
  name: string;
  lastWorkingDay: string;
}

/**
 * The daily offboarding job: everyone whose last working day is over leaves now (sign-in off,
 * reports moved, out of the directory). Safe to run any number of times a day.
 * today: the company's date, by default; a later one lets you try it out locally.
 */
export async function runOffboarding(today = todayIn(APP_TIME_ZONE)): Promise<OffboardingRunRow[]> {
  const rows = await callFn('job_run_offboarding', [today], LeftRowSchema);
  return rows.map((r) => ({
    employeeId: r.employee_id,
    name: r.name,
    lastWorkingDay: r.last_working_day,
  }));
}
