import { z } from 'zod';
import { MONTH_PATTERN } from '@/shared/utils/date.utils';
import { FIX_NOTE_MAX, FIX_REASON_MAX } from '../constants/attendance.constants';
import { DayKind, FixStatus, WorkMode } from '../enums/attendance.enums';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export const AttendanceTodaySchema = z.object({
  day: z.iso.date(),
  clockIn: z.iso.datetime({ offset: true }).nullable(),
  clockOut: z.iso.datetime({ offset: true }).nullable(),
  mode: z.enum(WorkMode).nullable(),
  shiftStart: z.string(),
  shiftEnd: z.string(),
  /** Past days with no clock-out and no fix request yet. */
  missingDays: z.number().int(),
  pendingFixes: z.number().int(),
  /** Who fix requests go to; null: HR decides. */
  managerName: z.string().nullable(),
});
export type AttendanceToday = z.infer<typeof AttendanceTodaySchema>;

export const MonthDaySchema = z.object({
  day: z.iso.date(),
  kind: z.enum(DayKind),
  mode: z.enum(WorkMode).nullable(),
  clockIn: z.iso.datetime({ offset: true }).nullable(),
  clockOut: z.iso.datetime({ offset: true }).nullable(),
  minutes: z.number().int().nullable(),
  /** The holiday's name, or the leave type. */
  label: z.string().nullable(),
  /** The latest fix request for the day, if any. */
  fixStatus: z.enum(FixStatus).nullable(),
});
export type MonthDay = z.infer<typeof MonthDaySchema>;

export const MonthQuerySchema = z.object({ month: z.string().regex(MONTH_PATTERN) });
export type MonthQuery = z.infer<typeof MonthQuerySchema>;
export const AttendanceMonthSchema = z.object({ month: z.string(), days: z.array(MonthDaySchema) });
export type AttendanceMonth = z.infer<typeof AttendanceMonthSchema>;

export const MyFixSchema = z.object({
  id: z.uuid(),
  day: z.iso.date(),
  clockIn: z.iso.datetime({ offset: true }),
  clockOut: z.iso.datetime({ offset: true }),
  mode: z.enum(WorkMode),
  reason: z.string(),
  status: z.enum(FixStatus),
  decidedBy: z.string().nullable(),
  decisionNote: z.string().nullable(),
});
export type MyFix = z.infer<typeof MyFixSchema>;
export const MyFixesSchema = z.object({ fixes: z.array(MyFixSchema) });

export const FixApprovalSchema = z.object({
  id: z.uuid(),
  employeeId: z.uuid(),
  employeeName: z.string(),
  employeeTitle: z.string(),
  photoVersion: z.number().nullable(),
  day: z.iso.date(),
  clockIn: z.iso.datetime({ offset: true }),
  clockOut: z.iso.datetime({ offset: true }),
  mode: z.enum(WorkMode),
  reason: z.string(),
  /** What the day has now, if anything. */
  recordedIn: z.iso.datetime({ offset: true }).nullable(),
  recordedOut: z.iso.datetime({ offset: true }).nullable(),
});
export type FixApproval = z.infer<typeof FixApprovalSchema>;
export const FixApprovalsSchema = z.object({ approvals: z.array(FixApprovalSchema) });

// ---- Actions ----

export const ClockInSchema = z.object({ mode: z.enum(WorkMode) });
export type ClockInInput = z.infer<typeof ClockInSchema>;
export const ClockOutSchema = z.object({});

interface FixFormMessages {
  dayRequired: string;
  timeRequired: string;
  outAfterIn: string;
  reasonRequired: string;
  reasonTooLong: string;
}

export function fixRequestSchema(m: FixFormMessages) {
  return z
    .object({
      day: z.iso.date(m.dayRequired),
      clockIn: z.string().regex(TIME_PATTERN, m.timeRequired),
      clockOut: z.string().regex(TIME_PATTERN, m.timeRequired),
      mode: z.enum(WorkMode),
      reason: z.string().trim().min(1, m.reasonRequired).max(FIX_REASON_MAX, m.reasonTooLong),
    })
    .refine((v) => v.clockOut > v.clockIn, { message: m.outAfterIn, path: ['clockOut'] });
}
export type FixRequestInput = z.input<ReturnType<typeof fixRequestSchema>>;
export type FixRequestValues = z.output<ReturnType<typeof fixRequestSchema>>;

export const CancelFixSchema = z.object({ fixId: z.uuid() });
export type CancelFixInput = z.infer<typeof CancelFixSchema>;

export const DecideFixSchema = z.object({
  fixId: z.uuid(),
  decision: z.enum(['approve', 'reject']),
  note: z.string().trim().max(FIX_NOTE_MAX).optional(),
});
export type DecideFixInput = z.infer<typeof DecideFixSchema>;

// ---- What the database returns ----

const Moment = z.coerce.date().transform((d) => d.toISOString());
const MaybeMoment = z.coerce
  .date()
  .nullable()
  .transform((d) => (d ? d.toISOString() : null));

export const TodayRowSchema = z
  .object({
    day: z.iso.date(),
    clock_in: MaybeMoment,
    clock_out: MaybeMoment,
    mode: z.enum(WorkMode).nullable(),
    shift_start: z.string(),
    shift_end: z.string(),
    missing_days: z.number().int(),
    pending_fixes: z.number().int(),
    manager_name: z.string().nullable(),
  })
  .transform((r): AttendanceToday => ({
    day: r.day,
    clockIn: r.clock_in,
    clockOut: r.clock_out,
    mode: r.mode,
    shiftStart: r.shift_start,
    shiftEnd: r.shift_end,
    missingDays: r.missing_days,
    pendingFixes: r.pending_fixes,
    managerName: r.manager_name,
  }));

export const MonthDayRowSchema = z
  .object({
    day: z.iso.date(),
    kind: z.enum(DayKind),
    mode: z.enum(WorkMode).nullable(),
    clock_in: MaybeMoment,
    clock_out: MaybeMoment,
    minutes: z.number().int().nullable(),
    label: z.string().nullable(),
    fix_status: z.enum(FixStatus).nullable(),
  })
  .transform((r): MonthDay => ({
    day: r.day,
    kind: r.kind,
    mode: r.mode,
    clockIn: r.clock_in,
    clockOut: r.clock_out,
    minutes: r.minutes,
    label: r.label,
    fixStatus: r.fix_status,
  }));

export const MyFixRowSchema = z
  .object({
    fix_id: z.uuid(),
    day: z.iso.date(),
    clock_in: Moment,
    clock_out: Moment,
    mode: z.enum(WorkMode),
    reason: z.string(),
    status: z.enum(FixStatus),
    decided_by: z.string().nullable(),
    decision_note: z.string().nullable(),
  })
  .transform((r): MyFix => ({
    id: r.fix_id,
    day: r.day,
    clockIn: r.clock_in,
    clockOut: r.clock_out,
    mode: r.mode,
    reason: r.reason,
    status: r.status,
    decidedBy: r.decided_by,
    decisionNote: r.decision_note,
  }));

export const FixApprovalRowSchema = z
  .object({
    fix_id: z.uuid(),
    employee_id: z.uuid(),
    employee_name: z.string(),
    employee_title: z.string(),
    photo_version: z.number().nullable(),
    day: z.iso.date(),
    clock_in: Moment,
    clock_out: Moment,
    mode: z.enum(WorkMode),
    reason: z.string(),
    recorded_in: MaybeMoment,
    recorded_out: MaybeMoment,
  })
  .transform((r): FixApproval => ({
    id: r.fix_id,
    employeeId: r.employee_id,
    employeeName: r.employee_name,
    employeeTitle: r.employee_title,
    photoVersion: r.photo_version,
    day: r.day,
    clockIn: r.clock_in,
    clockOut: r.clock_out,
    mode: r.mode,
    reason: r.reason,
    recordedIn: r.recorded_in,
    recordedOut: r.recorded_out,
  }));

export const ClockInRowSchema = z.object({ clock_in: Moment });
export const ClockOutRowSchema = z.object({ clock_out: Moment });
export const FixIdRowSchema = z.object({ fix_id: z.uuid() });
