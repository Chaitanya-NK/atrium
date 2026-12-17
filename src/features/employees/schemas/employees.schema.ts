import { z } from 'zod';
import { RoleKey } from '@/shared/enums/role-key.enum';
import {
  EMP_CODE_MAX,
  EMP_CODE_PATTERN,
  EMPLOYEE_NAME_MAX,
  EMPLOYEE_TITLE_MAX,
  EXIT_NOTE_MAX,
  EXTRA_ROLES,
} from '../constants/employees.constants';
import {
  EmployeeHistoryAction,
  EmployeeStage,
  ExitReason,
  HistoryField,
} from '../enums/employees.enums';

// ---- What the app uses ----

export const EmployeeSchema = z.object({
  employeeId: z.uuid(),
  name: z.string(),
  email: z.string(),
  title: z.string(),
  department: z.string(),
  location: z.string(),
  managerName: z.string().nullable(),
  empCode: z.string(),
  joinDate: z.iso.date(),
  lastWorkingDay: z.iso.date().nullable(),
  inviteSentAt: z.iso.datetime().nullable(),
  inviteExpiresAt: z.iso.datetime().nullable(),
});
export type Employee = z.infer<typeof EmployeeSchema>;

export const EmployeeListSchema = z.object({
  counts: z.record(z.enum(EmployeeStage), z.number().int()),
  rows: z.array(EmployeeSchema),
});
export type EmployeeList = z.infer<typeof EmployeeListSchema>;

export const EmployeeListQuerySchema = z.object({
  stage: z.enum(EmployeeStage).default(EmployeeStage.Active),
  search: z.string().max(100).optional(),
  departmentId: z.uuid().optional(),
  locationId: z.uuid().optional(),
});
export type EmployeeListQuery = z.infer<typeof EmployeeListQuerySchema>;

const NamedSchema = z.object({ id: z.uuid(), name: z.string() });
export type Named = z.infer<typeof NamedSchema>;

const ManagerOptionSchema = NamedSchema.extend({ title: z.string() });
export type ManagerOption = z.infer<typeof ManagerOptionSchema>;

export const EmployeeFormOptionsSchema = z.object({
  departments: z.array(NamedSchema),
  locations: z.array(NamedSchema),
  managers: z.array(ManagerOptionSchema),
  nextEmpCode: z.string(),
  canAssignRoles: z.boolean(),
});
export type EmployeeFormOptions = z.infer<typeof EmployeeFormOptionsSchema>;

/** Messages for the job fields Add employee and Edit job share. */
export interface JobMessages {
  titleRequired: string;
  titleTooLong: string;
  departmentRequired: string;
  locationRequired: string;
  joinDateRequired: string;
  empCodeRequired: string;
  empCodeInvalid: string;
}

export interface CreateEmployeeMessages extends JobMessages {
  nameRequired: string;
  nameTooLong: string;
  emailInvalid: string;
}

/** The job record's fields, with the same rules when adding someone and when editing. */
function jobFields(m: JobMessages) {
  return {
    title: z.string().trim().min(1, m.titleRequired).max(EMPLOYEE_TITLE_MAX, m.titleTooLong),
    departmentId: z.uuid(m.departmentRequired),
    locationId: z.uuid(m.locationRequired),
    /** '' = no manager (the very first person, or the CEO). */
    managerId: z.uuid().or(z.literal('')),
    joinDate: z.iso.date(m.joinDateRequired),
    empCode: z
      .string()
      .trim()
      .toUpperCase()
      .min(1, m.empCodeRequired)
      .max(EMP_CODE_MAX, m.empCodeInvalid)
      .regex(EMP_CODE_PATTERN, m.empCodeInvalid),
  };
}

/** Same rules in the browser (translated messages) and on the server (codes). */
export function createEmployeeSchema(m: CreateEmployeeMessages) {
  return z.object({
    name: z.string().trim().min(1, m.nameRequired).max(EMPLOYEE_NAME_MAX, m.nameTooLong),
    email: z.string().trim().toLowerCase().pipe(z.email(m.emailInvalid)),
    ...jobFields(m),
    roles: z.array(z.enum(EXTRA_ROLES)),
    sendInvite: z.boolean(),
  });
}
export type CreateEmployeeInput = z.input<ReturnType<typeof createEmployeeSchema>>;
export type CreateEmployeeValues = z.output<ReturnType<typeof createEmployeeSchema>>;

/** HR edits the job record. Birthday is optional ('' = not known). */
export function updateJobSchema(m: JobMessages & { birthDateInvalid: string }) {
  return z.object({
    employeeId: z.uuid(),
    ...jobFields(m),
    birthDate: z.iso.date(m.birthDateInvalid).or(z.literal('')),
  });
}
export type UpdateJobInput = z.input<ReturnType<typeof updateJobSchema>>;
export type UpdateJobValues = z.output<ReturnType<typeof updateJobSchema>>;

export interface OffboardMessages {
  lastDayRequired: string;
  noteTooLong: string;
}

/** HR schedules (or changes) an exit. reportsTo '' = nobody reports to them. */
export function offboardSchema(m: OffboardMessages) {
  return z.object({
    employeeId: z.uuid(),
    lastDay: z.iso.date(m.lastDayRequired),
    reason: z.enum(ExitReason),
    reportsTo: z.uuid().or(z.literal('')),
    note: z.string().trim().max(EXIT_NOTE_MAX, m.noteTooLong),
  });
}
export type OffboardInput = z.input<ReturnType<typeof offboardSchema>>;
export type OffboardValues = z.output<ReturnType<typeof offboardSchema>>;

export const CancelOffboardingSchema = z.object({ employeeId: z.uuid() });
export type CancelOffboardingInput = z.infer<typeof CancelOffboardingSchema>;

/** How the invite went, for the message after saving. */
export type InviteOutcome = 'sent' | 'not_sent' | 'email_failed';

export const SendInviteSchema = z.object({ employeeId: z.uuid() });
export type SendInviteInput = z.infer<typeof SendInviteSchema>;

const DirectReportSchema = z.object({ id: z.uuid(), name: z.string() });

export const EmployeeDetailSchema = z.object({
  employeeId: z.uuid(),
  name: z.string(),
  email: z.string(),
  stage: z.enum(EmployeeStage),
  title: z.string(),
  departmentId: z.uuid(),
  department: z.string(),
  locationId: z.uuid(),
  location: z.string(),
  managerId: z.uuid().nullable(),
  managerName: z.string().nullable(),
  managerTitle: z.string().nullable(),
  joinDate: z.iso.date(),
  empCode: z.string(),
  birthDate: z.iso.date().nullable(),
  hasPassword: z.boolean(),
  hasGoogle: z.boolean(),
  lastLoginAt: z.iso.datetime().nullable(),
  roles: z.array(z.enum(RoleKey)),
  directReports: z.array(DirectReportSchema),
  lastWorkingDay: z.iso.date().nullable(),
  exitReason: z.enum(ExitReason).nullable(),
  /** HR only: never on the profile. */
  exitNote: z.string().nullable(),
  exitReportsTo: z.uuid().nullable(),
  exitReportsToName: z.string().nullable(),
});
export type EmployeeDetail = z.infer<typeof EmployeeDetailSchema>;

export const EmployeeIdParamsSchema = z.object({ id: z.uuid() });

// ---- What the database returns ----

const isoOrNull = (value: Date | null) => (value ? value.toISOString() : null);

export const EmployeeRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    email: z.string(),
    title: z.string(),
    department: z.string(),
    location: z.string(),
    manager_name: z.string().nullable(),
    emp_code: z.string(),
    join_date: z.iso.date(),
    last_working_day: z.iso.date().nullable(),
    invite_sent_at: z.date().nullable(),
    invite_expires_at: z.date().nullable(),
  })
  .transform((r): Employee => ({
    employeeId: r.employee_id,
    name: r.name,
    email: r.email,
    title: r.title,
    department: r.department,
    location: r.location,
    managerName: r.manager_name,
    empCode: r.emp_code,
    joinDate: r.join_date,
    lastWorkingDay: r.last_working_day,
    inviteSentAt: isoOrNull(r.invite_sent_at),
    inviteExpiresAt: isoOrNull(r.invite_expires_at),
  }));

export const StageCountRowSchema = z.object({
  stage: z.enum(EmployeeStage),
  // count(*) is a bigint, which postgres.js hands over as a string.
  total: z.coerce.number().int(),
});

export const FormOptionsRowSchema = z
  .object({
    departments: z.array(NamedSchema),
    locations: z.array(NamedSchema),
    managers: z.array(ManagerOptionSchema),
    next_emp_code: z.string(),
    can_assign_roles: z.boolean(),
  })
  .transform((r): EmployeeFormOptions => ({
    departments: r.departments,
    locations: r.locations,
    managers: r.managers,
    nextEmpCode: r.next_emp_code,
    canAssignRoles: r.can_assign_roles,
  }));

export const CreatedEmployeeRowSchema = z.object({
  employee_id: z.uuid(),
  invite_expires_at: z.date().nullable(),
});

export const EmployeeDetailRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    email: z.string(),
    stage: z.enum(EmployeeStage),
    title: z.string(),
    department_id: z.uuid(),
    department: z.string(),
    location_id: z.uuid(),
    location: z.string(),
    manager_id: z.uuid().nullable(),
    manager_name: z.string().nullable(),
    manager_title: z.string().nullable(),
    join_date: z.iso.date(),
    emp_code: z.string(),
    birth_date: z.iso.date().nullable(),
    has_password: z.boolean(),
    has_google: z.boolean(),
    last_login_at: z.date().nullable(),
    roles: z.array(z.enum(RoleKey)),
    direct_reports: z.array(DirectReportSchema),
    last_working_day: z.iso.date().nullable(),
    exit_reason: z.enum(ExitReason).nullable(),
    exit_note: z.string().nullable(),
    exit_reports_to: z.uuid().nullable(),
    exit_reports_to_name: z.string().nullable(),
  })
  .transform((r): EmployeeDetail => ({
    employeeId: r.employee_id,
    name: r.name,
    email: r.email,
    stage: r.stage,
    title: r.title,
    departmentId: r.department_id,
    department: r.department,
    locationId: r.location_id,
    location: r.location,
    managerId: r.manager_id,
    managerName: r.manager_name,
    managerTitle: r.manager_title,
    joinDate: r.join_date,
    empCode: r.emp_code,
    birthDate: r.birth_date,
    hasPassword: r.has_password,
    hasGoogle: r.has_google,
    lastLoginAt: isoOrNull(r.last_login_at),
    roles: r.roles,
    directReports: r.direct_reports,
    lastWorkingDay: r.last_working_day,
    exitReason: r.exit_reason,
    exitNote: r.exit_note,
    exitReportsTo: r.exit_reports_to,
    exitReportsToName: r.exit_reports_to_name,
  }));

export const UpdatedJobRowSchema = z.object({ changed: z.number().int() });

export const OffboardedRowSchema = z.object({ exited: z.boolean() });

// ---- History ----

const HistoryChangeSchema = z.object({
  field: z.enum(HistoryField),
  from: z.string().nullable(),
  to: z.string().nullable(),
});
export type HistoryChange = z.infer<typeof HistoryChangeSchema>;

export const EmployeeHistoryEntrySchema = z.object({
  id: z.string(),
  action: z.enum(EmployeeHistoryAction),
  /** The person who made the change, for their avatar. Null: the system (the daily exit job). */
  actorId: z.uuid().nullable(),
  actorName: z.string().nullable(),
  createdAt: z.iso.datetime(),
  changes: z.array(HistoryChangeSchema),
  rolesAdded: z.array(z.enum(RoleKey)),
  rolesRemoved: z.array(z.enum(RoleKey)),
  invited: z.boolean(),
  method: z.enum(['password', 'google']).nullable(),
  lastWorkingDay: z.iso.date().nullable(),
  reportsMoved: z.array(z.string()),
  reportsTo: z.string().nullable(),
});
export type EmployeeHistoryEntry = z.infer<typeof EmployeeHistoryEntrySchema>;

export const EmployeeHistorySchema = z.object({
  total: z.number().int(),
  entries: z.array(EmployeeHistoryEntrySchema),
});
export type EmployeeHistory = z.infer<typeof EmployeeHistorySchema>;

/** Every action's details, in one shape: each action fills in the parts it has. */
const HistoryDetailsSchema = z.object({
  changes: z.array(HistoryChangeSchema).default([]),
  added: z.array(z.enum(RoleKey)).default([]),
  removed: z.array(z.enum(RoleKey)).default([]),
  invited: z.boolean().default(false),
  method: z.enum(['password', 'google']).nullable().default(null),
  last_working_day: z.iso.date().nullable().default(null),
  reports_moved: z.array(z.string()).default([]),
  reports_to: z.string().nullable().default(null),
});

export const EmployeeHistoryRowSchema = z
  .object({
    // bigints arrive as strings from postgres.js.
    id: z.coerce.string(),
    action: z.enum(EmployeeHistoryAction),
    actor_employee_id: z.uuid().nullable(),
    actor_name: z.string().nullable(),
    created_at: z.date(),
    details: HistoryDetailsSchema,
    total: z.coerce.number().int(),
  })
  .transform((r) => ({
    total: r.total,
    entry: {
      id: r.id,
      action: r.action,
      actorId: r.actor_employee_id,
      actorName: r.actor_name,
      createdAt: r.created_at.toISOString(),
      changes: r.details.changes,
      rolesAdded: r.details.added,
      rolesRemoved: r.details.removed,
      invited: r.details.invited,
      method: r.details.method,
      lastWorkingDay: r.details.last_working_day,
      reportsMoved: r.details.reports_moved,
      reportsTo: r.details.reports_to,
    } satisfies EmployeeHistoryEntry,
  }));
