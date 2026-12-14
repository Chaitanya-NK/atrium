import { z } from 'zod';

const DatedItemSchema = z.object({ date: z.iso.date(), name: z.string() });

export const HomeSummarySchema = z.object({
  firstName: z.string(),
  leaveAvailable: z.number(),
  myPending: z.number().int(),
  approvalsWaiting: z.number().int(),
  canApprove: z.boolean(),
  nextHoliday: DatedItemSchema.nullable(),
  nextLeave: z.object({ start: z.iso.date(), end: z.iso.date(), type: z.string() }).nullable(),
  outToday: z.array(
    z.object({ id: z.uuid(), name: z.string(), title: z.string(), until: z.iso.date() }),
  ),
});
export type HomeSummary = z.infer<typeof HomeSummarySchema>;

export const SummaryRowSchema = z.object({
  first_name: z.string(),
  leave_available: z.coerce.number(),
  my_pending: z.number().int(),
  approvals_waiting: z.number().int(),
  can_approve: z.boolean(),
  next_holiday_date: z.iso.date().nullable(),
  next_holiday_name: z.string().nullable(),
  next_leave_start: z.iso.date().nullable(),
  next_leave_end: z.iso.date().nullable(),
  next_leave_type: z.string().nullable(),
});

export const OutTodayRowSchema = z.object({
  employee_id: z.uuid(),
  name: z.string(),
  title: z.string(),
  until_date: z.iso.date(),
});
