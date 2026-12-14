import { z } from 'zod';
import { LeaveRequestStatus } from '../enums/leave.enums';
import {
  LEAVE_YEAR_MAX,
  LEAVE_YEAR_MIN,
  LEAVE_REASON_MAX,
  LEAVE_REASON_MIN,
  LEAVE_DECISIONS,
  LEAVE_NOTE_MAX,
} from '../constants/leave.constants';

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

export const LeaveTypeSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  color: z.string(),
  isPaid: z.boolean(),
});
export type LeaveType = z.infer<typeof LeaveTypeSchema>;

export const LeaveTypeRowSchema = z.object({
  leave_type_id: z.uuid(),
  name: z.string(),
  color: z.string(),
  is_paid: z.boolean(),
});

export interface ApplyLeaveMessages {
  typeRequired: string;
  datesRequired: string;
  endBeforeStart: string;
  reasonTooShort: string;
  reasonTooLong: string;
}

export function createApplyLeaveSchema(messages: ApplyLeaveMessages) {
  return z
    .object({
      leaveTypeId: z.uuid(messages.typeRequired),
      startDate: z.iso.date(messages.datesRequired),
      endDate: z.iso.date(messages.datesRequired),
      reason: z
        .string()
        .trim()
        .min(LEAVE_REASON_MIN, messages.reasonTooShort)
        .max(LEAVE_REASON_MAX, messages.reasonTooLong),
    })
    .refine((v) => v.endDate >= v.startDate, {
      message: messages.endBeforeStart,
      path: ['startDate'],
    });
}
export type ApplyLeaveInput = z.infer<ReturnType<typeof createApplyLeaveSchema>>;

export const ApplyLeaveResultSchema = z.object({ request_id: z.uuid(), days: z.coerce.number() });

export const LeaveOverviewSchema = z.object({
  balances: z.array(LeaveBalanceSchema),
  requests: z.array(LeaveRequestSchema),
  types: z.array(LeaveTypeSchema),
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

export const ApprovalSchema = z.object({
  id: z.uuid(),
  employeeId: z.uuid(),
  employeeName: z.string(),
  employeeTitle: z.string(),
  typeName: z.string(),
  typeColor: z.string(),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  days: z.number(),
  reason: z.string(),
  requestedAt: z.coerce.date(),
  balance: z.number().nullable(),
});
export type Approval = z.infer<typeof ApprovalSchema>;

export const ApprovalRowSchema = z.object({
  request_id: z.uuid(),
  employee_id: z.uuid(),
  employee_name: z.string(),
  employee_title: z.string(),
  type_name: z.string(),
  type_color: z.string(),
  start_date: z.iso.date(),
  end_date: z.iso.date(),
  days: z.coerce.number(),
  reason: z.string(),
  requested_at: z.date(),
  balance: z.coerce.number().nullable(),
});

export const DecideLeaveSchema = z.object({
  requestId: z.uuid(),
  decision: z.enum(LEAVE_DECISIONS),
  note: z.string().trim().max(LEAVE_NOTE_MAX).optional(),
});
export type DecideLeaveInput = z.infer<typeof DecideLeaveSchema>;

export const DecideResultSchema = z.object({ request_id: z.uuid(), status: z.string() });
