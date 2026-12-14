import { z } from 'zod';
import { LeaveRequestStatus } from '../enums/leave.enums';
import { LEAVE_YEAR_MAX, LEAVE_YEAR_MIN } from '../constants/leave.constants';

// ── What the browser receives ────────────────────────────────────────────
export const LeaveBalanceSchema = z.object({
  typeId: z.uuid(),
  code: z.string(),
  name: z.string(),
  color: z.string(),
  accrued: z.number(),
  used: z.number(),
  pending: z.number(),
  available: z.number(),
});
export type LeaveBalance = z.infer<typeof LeaveBalanceSchema>;

export const LeaveRequestSchema = z.object({
  id: z.uuid(),
  typeName: z.string(),
  typeColor: z.string(),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  days: z.number(),
  reason: z.string(),
  status: z.enum(LeaveRequestStatus),
  approverName: z.string().nullable(),
  decisionNote: z.string().nullable(),
});
export type LeaveRequest = z.infer<typeof LeaveRequestSchema>;

export const HolidaySchema = z.object({
  date: z.iso.date(),
  name: z.string(),
  isOptional: z.boolean(),
});
export type Holiday = z.infer<typeof HolidaySchema>;

export const LeaveOverviewSchema = z.object({
  balances: z.array(LeaveBalanceSchema),
  requests: z.array(LeaveRequestSchema),
  holidays: z.array(HolidaySchema),
});
export type LeaveOverview = z.infer<typeof LeaveOverviewSchema>;

export const OverviewQuerySchema = z.object({
  year: z.coerce.number().int().min(LEAVE_YEAR_MIN).max(LEAVE_YEAR_MAX),
});

// ── What Postgres returns (numeric arrives as a string, hence coerce) ────
export const BalanceRowSchema = z.object({
  leave_type_id: z.uuid(),
  code: z.string(),
  name: z.string(),
  color: z.string(),
  accrued: z.coerce.number(),
  used: z.coerce.number(),
  pending: z.coerce.number(),
});

export const RequestRowSchema = z.object({
  request_id: z.uuid(),
  type_name: z.string(),
  type_color: z.string(),
  start_date: z.iso.date(),
  end_date: z.iso.date(),
  days: z.coerce.number(),
  reason: z.string(),
  status: z.enum(LeaveRequestStatus),
  approver_name: z.string().nullable(),
  decision_note: z.string().nullable(),
});

export const HolidayRowSchema = z.object({
  date: z.iso.date(),
  name: z.string(),
  is_optional: z.boolean(),
});
