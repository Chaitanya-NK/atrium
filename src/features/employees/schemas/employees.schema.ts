import { z } from 'zod';
import {
  EMP_CODE_MAX,
  EMP_CODE_PATTERN,
  EMPLOYEE_NAME_MAX,
  EMPLOYEE_TITLE_MAX,
  EXTRA_ROLES,
} from '../constants/employees.constants';
import { EmployeeStage } from '../enums/employees.enums';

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

export interface CreateEmployeeMessages {
  nameRequired: string;
  nameTooLong: string;
  emailInvalid: string;
  titleRequired: string;
  titleTooLong: string;
  departmentRequired: string;
  locationRequired: string;
  joinDateRequired: string;
  empCodeRequired: string;
  empCodeInvalid: string;
}

/** Same rules in the browser (translated messages) and on the server (codes). */
export function createEmployeeSchema(m: CreateEmployeeMessages) {
  return z.object({
    name: z.string().trim().min(1, m.nameRequired).max(EMPLOYEE_NAME_MAX, m.nameTooLong),
    email: z.string().trim().toLowerCase().pipe(z.email(m.emailInvalid)),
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
    roles: z.array(z.enum(EXTRA_ROLES)),
    sendInvite: z.boolean(),
  });
}
export type CreateEmployeeInput = z.input<ReturnType<typeof createEmployeeSchema>>;
export type CreateEmployeeValues = z.output<ReturnType<typeof createEmployeeSchema>>;

/** How the invite went, for the message after saving. */
export type InviteOutcome = 'sent' | 'not_sent' | 'email_failed';

export const SendInviteSchema = z.object({ employeeId: z.uuid() });
export type SendInviteInput = z.infer<typeof SendInviteSchema>;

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
