import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

const CreditRowSchema = z.object({
  employee_id: z.uuid(),
  name: z.string(),
  leave_type: z.string(),
  kind: z.enum(['monthly', 'yearly', 'carry_forward']),
  period: z.iso.date(),
  days: z.coerce.number(),
});

export interface LeaveCredit {
  name: string;
  leaveType: string;
  kind: 'monthly' | 'yearly' | 'carry_forward';
  period: string;
  days: number;
}

/**
 * The daily leave job: credits monthly leave, the yearly grant and January's carry-forward, each
 * once. Safe to run any number of times. today: the company's date by default; a later one lets
 * you try it locally.
 */
export async function runLeaveAccrual(today = todayIn(APP_TIME_ZONE)): Promise<LeaveCredit[]> {
  const rows = await callFn('job_run_leave_accrual', [today], CreditRowSchema);
  return rows.map((r) => ({
    name: r.name,
    leaveType: r.leave_type,
    kind: r.kind,
    period: r.period,
    days: r.days,
  }));
}
