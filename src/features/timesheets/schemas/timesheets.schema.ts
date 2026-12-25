import { z } from 'zod';
import { RETURN_NOTE_MAX } from '../constants/timesheets.constants';
import { MONTH_PATTERN } from '@/shared/utils/date.utils';
import { DayKind, RowKind, TimesheetStatus } from '../enums/timesheets.enums';

const DaySchema = z.object({
  day: z.iso.date(),
  kind: z.enum(DayKind),
  /** The holiday or leave type, for those days. */
  label: z.string().nullable(),
});
export type WeekDay = z.infer<typeof DaySchema>;

/** Postgres numerics come back as strings. */
const Hours = z.union([z.number(), z.string()]).transform((v) => Number(v));

const RowSchema = z.object({
  kind: z.enum(RowKind),
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  billable: z.boolean(),
  role: z.string().nullable(),
  allocation: z.number().nullable(),
  /** Their share of the week's expected hours; null for internal time. */
  planned: Hours.nullable(),
  /** 'YYYY-MM-DD' → hours. */
  hours: z.record(z.string(), Hours),
  total: Hours,
});
export type WeekRow = z.infer<typeof RowSchema>;

const BucketSchema = z.object({ id: z.uuid(), code: z.string(), name: z.string() });
export type Bucket = z.infer<typeof BucketSchema>;

export const WeekSchema = z.object({
  weekStart: z.iso.date(),
  status: z.enum(TimesheetStatus),
  returnNote: z.string().nullable(),
  submittedAt: z.string().nullable(),
  decidedAt: z.string().nullable(),
  decidedBy: z.string().nullable(),
  managerName: z.string().nullable(),
  expected: z.number(),
  days: z.array(DaySchema),
  rows: z.array(RowSchema),
  buckets: z.array(BucketSchema),
});
export type Week = z.infer<typeof WeekSchema>;

export const MyWeekSchema = z.object({
  weekStart: z.iso.date(),
  status: z.enum(TimesheetStatus),
  total: z.number(),
  returnNote: z.string().nullable(),
  decidedBy: z.string().nullable(),
  decidedAt: z.string().nullable(),
});
export type MyWeek = z.infer<typeof MyWeekSchema>;
export const MyWeeksSchema = z.object({ weeks: z.array(MyWeekSchema) });

export const ApprovalSchema = z.object({
  id: z.uuid(),
  employeeId: z.uuid(),
  name: z.string(),
  title: z.string(),
  photoVersion: z.number().nullable(),
  weekStart: z.iso.date(),
  submittedAt: z.string().nullable(),
  total: z.number(),
  expected: z.number(),
  days: z.array(DaySchema),
  rows: z.array(RowSchema),
});
export type TimesheetApproval = z.infer<typeof ApprovalSchema>;
export const ApprovalsSchema = z.object({ approvals: z.array(ApprovalSchema) });

export const MissingSchema = z.object({
  employeeId: z.uuid(),
  name: z.string(),
  title: z.string(),
  photoVersion: z.number().nullable(),
  draftHours: z.number(),
});
export type MissingWeek = z.infer<typeof MissingSchema>;
export const MissingListSchema = z.object({ people: z.array(MissingSchema) });

export const WeekQuerySchema = z.object({ week: z.iso.date() });

// ---- Actions ----

const EntrySchema = z
  .object({
    projectId: z.uuid().optional(),
    bucketId: z.uuid().optional(),
    day: z.iso.date(),
    hours: z.number().min(0).max(24),
  })
  .refine((e) => (e.projectId === undefined) !== (e.bucketId === undefined));
export type Entry = z.infer<typeof EntrySchema>;

export const SaveWeekSchema = z.object({
  weekStart: z.iso.date(),
  entries: z.array(EntrySchema).max(7 * 40),
});
export type SaveWeekInput = z.infer<typeof SaveWeekSchema>;

export const SubmitWeekSchema = z.object({ weekStart: z.iso.date() });
export type SubmitWeekInput = z.infer<typeof SubmitWeekSchema>;

export const DecideTimesheetSchema = z.object({
  timesheetId: z.uuid(),
  decision: z.enum(['approve', 'return']),
  note: z.string().trim().max(RETURN_NOTE_MAX).optional(),
});
export type DecideTimesheetInput = z.infer<typeof DecideTimesheetSchema>;

// ---- What the database returns ----

export const WeekRowSchema = z
  .object({
    week_start: z.iso.date(),
    status: z.enum(TimesheetStatus),
    return_note: z.string().nullable(),
    submitted_at: z.string().nullable(),
    decided_at: z.string().nullable(),
    decided_by: z.string().nullable(),
    manager_name: z.string().nullable(),
    expected: Hours,
    days: z.array(DaySchema),
    rows: z.array(RowSchema),
    buckets: z.array(BucketSchema),
  })
  .transform((r): Week => ({
    weekStart: r.week_start,
    status: r.status,
    returnNote: r.return_note,
    submittedAt: r.submitted_at,
    decidedAt: r.decided_at,
    decidedBy: r.decided_by,
    managerName: r.manager_name,
    expected: r.expected,
    days: r.days,
    rows: r.rows,
    buckets: r.buckets,
  }));

export const MyWeekRowSchema = z
  .object({
    week_start: z.iso.date(),
    status: z.enum(TimesheetStatus),
    total: Hours,
    return_note: z.string().nullable(),
    decided_by: z.string().nullable(),
    decided_at: z.string().nullable(),
  })
  .transform((r): MyWeek => ({
    weekStart: r.week_start,
    status: r.status,
    total: r.total,
    returnNote: r.return_note,
    decidedBy: r.decided_by,
    decidedAt: r.decided_at,
  }));

export const ApprovalRowSchema = z
  .object({
    timesheet_id: z.uuid(),
    employee_id: z.uuid(),
    name: z.string(),
    title: z.string(),
    photo_version: z.number().nullable(),
    week_start: z.iso.date(),
    submitted_at: z.string().nullable(),
    total: Hours,
    expected: Hours,
    days: z.array(DaySchema),
    rows: z.array(RowSchema),
  })
  .transform((r): TimesheetApproval => ({
    id: r.timesheet_id,
    employeeId: r.employee_id,
    name: r.name,
    title: r.title,
    photoVersion: r.photo_version,
    weekStart: r.week_start,
    submittedAt: r.submitted_at,
    total: r.total,
    expected: r.expected,
    days: r.days,
    rows: r.rows,
  }));

export const MissingRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    title: z.string(),
    photo_version: z.number().nullable(),
    draft_hours: Hours,
  })
  .transform((r): MissingWeek => ({
    employeeId: r.employee_id,
    name: r.name,
    title: r.title,
    photoVersion: r.photo_version,
    draftHours: r.draft_hours,
  }));

export const TotalRowSchema = z.object({ total: Hours });

// ---- Project hours and the report ----

export const ProjectHoursRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    title: z.string(),
    photo_version: z.number().nullable(),
    role: z.string().nullable(),
    allocation: z.number().nullable(),
    planned: Hours,
    logged: Hours,
    waiting: Hours,
  })
  .transform((r) => ({
    id: r.employee_id,
    name: r.name,
    title: r.title,
    photoVersion: r.photo_version,
    role: r.role,
    allocation: r.allocation,
    planned: r.planned,
    logged: r.logged,
    waiting: r.waiting,
  }));
export const ProjectHoursPersonSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  title: z.string(),
  photoVersion: z.number().nullable(),
  role: z.string().nullable(),
  /** null: not on the project any more. */
  allocation: z.number().nullable(),
  planned: z.number(),
  /** Submitted and approved. */
  logged: z.number(),
  /** Of logged, what's still waiting for approval. */
  waiting: z.number(),
});
export type ProjectHoursPerson = z.infer<typeof ProjectHoursPersonSchema>;
export const ProjectHoursSchema = z.object({ people: z.array(ProjectHoursPersonSchema) });

export const ProjectHoursParamsSchema = z.object({ id: z.uuid() });
export const ProjectHoursQuerySchema = z
  .object({ from: z.iso.date(), to: z.iso.date() })
  .refine((q) => q.from <= q.to);

export const ReportQuerySchema = z.object({ month: z.string().regex(MONTH_PATTERN) });

export const ReportLineSchema = z.object({
  employeeId: z.uuid(),
  empCode: z.string(),
  name: z.string(),
  department: z.string(),
  weekStart: z.iso.date(),
  status: z.enum(TimesheetStatus),
  rowKind: z.enum(RowKind),
  rowId: z.uuid(),
  code: z.string(),
  rowName: z.string(),
  client: z.string().nullable(),
  billable: z.boolean(),
  hours: z.number(),
});
export type ReportLine = z.infer<typeof ReportLineSchema>;

const ReportWeekSchema = z.object({
  weekStart: z.iso.date(),
  /** null: no sheet for that week yet. */
  status: z.enum(TimesheetStatus).nullable(),
  timesheetId: z.uuid().nullable(),
});
export type ReportWeek = z.infer<typeof ReportWeekSchema>;

export const ReportPersonSchema = z.object({
  id: z.uuid(),
  empCode: z.string(),
  name: z.string(),
  title: z.string(),
  department: z.string(),
  expected: z.number(),
  weeks: z.array(ReportWeekSchema),
});
export type ReportPerson = z.infer<typeof ReportPersonSchema>;
export const ReportSchema = z.object({
  lines: z.array(ReportLineSchema),
  people: z.array(ReportPersonSchema),
});
export type TimesheetReport = z.infer<typeof ReportSchema>;

export const ReportLineRowSchema = z
  .object({
    employee_id: z.uuid(),
    emp_code: z.string(),
    name: z.string(),
    department: z.string(),
    week_start: z.iso.date(),
    status: z.enum(TimesheetStatus),
    row_kind: z.enum(RowKind),
    row_id: z.uuid(),
    code: z.string(),
    row_name: z.string(),
    client: z.string().nullable(),
    billable: z.boolean(),
    hours: Hours,
  })
  .transform((r): ReportLine => ({
    employeeId: r.employee_id,
    empCode: r.emp_code,
    name: r.name,
    department: r.department,
    weekStart: r.week_start,
    status: r.status,
    rowKind: r.row_kind,
    rowId: r.row_id,
    code: r.code,
    rowName: r.row_name,
    client: r.client,
    billable: r.billable,
    hours: r.hours,
  }));

export const ReportPersonRowSchema = z
  .object({
    employee_id: z.uuid(),
    emp_code: z.string(),
    name: z.string(),
    title: z.string(),
    department: z.string(),
    expected: Hours,
    weeks: z.array(
      z.object({
        week_start: z.iso.date(),
        status: z.enum(TimesheetStatus).nullable(),
        timesheet_id: z.uuid().nullable(),
      }),
    ),
  })
  .transform((r): ReportPerson => ({
    id: r.employee_id,
    empCode: r.emp_code,
    name: r.name,
    title: r.title,
    department: r.department,
    expected: r.expected,
    weeks: r.weeks.map((w) => ({
      weekStart: w.week_start,
      status: w.status,
      timesheetId: w.timesheet_id,
    })),
  }));

export const ReopenTimesheetSchema = z.object({
  timesheetId: z.uuid(),
  note: z.string().trim().min(1).max(RETURN_NOTE_MAX),
});
export type ReopenTimesheetInput = z.infer<typeof ReopenTimesheetSchema>;
