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

// ---- Team (managers) and report (HR) ----

export const TeamTodayMemberSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  title: z.string(),
  photoVersion: z.number().nullable(),
  kind: z.enum(DayKind),
  mode: z.enum(WorkMode).nullable(),
  clockIn: z.iso.datetime({ offset: true }).nullable(),
  clockOut: z.iso.datetime({ offset: true }).nullable(),
  label: z.string().nullable(),
  leaveUntil: z.iso.date().nullable(),
  monthWorked: z.number().int(),
  monthMinutes: z.number().int(),
  monthMissing: z.number().int(),
});
export type TeamTodayMember = z.infer<typeof TeamTodayMemberSchema>;
export const TeamTodaySchema = z.object({ members: z.array(TeamTodayMemberSchema) });

const TeamDaySchema = z.object({
  day: z.iso.date(),
  kind: z.enum(DayKind),
  mode: z.enum(WorkMode).nullable(),
  label: z.string().nullable(),
});
export type TeamDay = z.infer<typeof TeamDaySchema>;
export const TeamMonthSchema = z.object({
  month: z.string(),
  people: z.array(z.object({ id: z.uuid(), name: z.string(), days: z.array(TeamDaySchema) })),
});
export type TeamMonth = z.infer<typeof TeamMonthSchema>;

export const ReportQuerySchema = z.object({
  month: z.string().regex(MONTH_PATTERN),
  /** Empty: every department. */
  department: z.uuid().or(z.literal('')).default(''),
});
export type ReportQuery = z.infer<typeof ReportQuerySchema>;

export const ReportRowSchema = z.object({
  id: z.uuid(),
  empCode: z.string(),
  name: z.string(),
  department: z.string(),
  /** Days they were expected to work: worked, forgot to clock out, on leave or absent. */
  workingDays: z.number().int(),
  worked: z.number().int(),
  office: z.number().int(),
  remote: z.number().int(),
  leave: z.number().int(),
  absent: z.number().int(),
  missing: z.number().int(),
  totalMinutes: z.number().int(),
});
export type ReportRow = z.infer<typeof ReportRowSchema>;
export const AttendanceReportSchema = z.object({
  month: z.string(),
  rows: z.array(ReportRowSchema),
  departments: z.array(z.object({ id: z.uuid(), name: z.string() })),
});
export type AttendanceReport = z.infer<typeof AttendanceReportSchema>;

export const TeamTodayRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    title: z.string(),
    photo_version: z.number().nullable(),
    kind: z.enum(DayKind),
    mode: z.enum(WorkMode).nullable(),
    clock_in: MaybeMoment,
    clock_out: MaybeMoment,
    label: z.string().nullable(),
    leave_until: z.iso.date().nullable(),
    month_worked: z.number().int(),
    month_minutes: z.number().int(),
    month_missing: z.number().int(),
  })
  .transform((r): TeamTodayMember => ({
    id: r.employee_id,
    name: r.name,
    title: r.title,
    photoVersion: r.photo_version,
    kind: r.kind,
    mode: r.mode,
    clockIn: r.clock_in,
    clockOut: r.clock_out,
    label: r.label,
    leaveUntil: r.leave_until,
    monthWorked: r.month_worked,
    monthMinutes: r.month_minutes,
    monthMissing: r.month_missing,
  }));

export const TeamMonthRowSchema = z.object({
  employee_id: z.uuid(),
  name: z.string(),
  day: z.iso.date(),
  kind: z.enum(DayKind),
  mode: z.enum(WorkMode).nullable(),
  label: z.string().nullable(),
});

export const ReportDbRowSchema = z
  .object({
    employee_id: z.uuid(),
    emp_code: z.string(),
    name: z.string(),
    department: z.string(),
    working_days: z.number().int(),
    worked: z.number().int(),
    office: z.number().int(),
    remote: z.number().int(),
    leave_days: z.number().int(),
    absent: z.number().int(),
    missing: z.number().int(),
    total_minutes: z.number().int(),
  })
  .transform((r): ReportRow => ({
    id: r.employee_id,
    empCode: r.emp_code,
    name: r.name,
    department: r.department,
    workingDays: r.working_days,
    worked: r.worked,
    office: r.office,
    remote: r.remote,
    leave: r.leave_days,
    absent: r.absent,
    missing: r.missing,
    totalMinutes: r.total_minutes,
  }));
