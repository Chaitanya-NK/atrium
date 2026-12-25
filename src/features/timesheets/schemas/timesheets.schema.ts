import { z } from 'zod';
import { RETURN_NOTE_MAX } from '../constants/timesheets.constants';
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
