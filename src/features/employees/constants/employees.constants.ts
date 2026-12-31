import { RoleKey } from '@/shared/enums/role-key.enum';
import { EmployeeStage, ExitReason } from '../enums/employees.enums';

/** Who may open these pages. The database is the real guard (permission employee.manage). */
export const EMPLOYEE_MANAGE_ROLES = [RoleKey.Hr, RoleKey.Admin] as const;

export const EMPLOYEE_STAGES = [
  EmployeeStage.Active,
  EmployeeStage.Invited,
  EmployeeStage.Leaving,
  EmployeeStage.Exited,
] as const;

/** Roles the Add employee form offers on top of Employee, which everyone has. */
export const EXTRA_ROLES = [
  RoleKey.Manager,
  RoleKey.Hr,
  RoleKey.It,
  RoleKey.Finance,
  RoleKey.Facilities,
  RoleKey.InternalCommittee,
  RoleKey.EthicsOfficer,
  RoleKey.Ceo,
  RoleKey.Admin,
] as const;

export const EMPLOYEE_NAME_MAX = 120;
export const EMPLOYEE_TITLE_MAX = 100;
export const EMP_CODE_MAX = 20;
/** Letters, digits and dashes, e.g. LUM032 or ENG-104. */
export const EMP_CODE_PATTERN = /^[A-Za-z0-9-]+$/;

export const CREATE_EMPLOYEE_RULES = [
  'email_taken',
  'emp_code_taken',
  'department_not_found',
  'location_not_found',
  'manager_not_active',
  'unknown_role',
  'roles_not_allowed',
] as const;
export type CreateEmployeeRule = (typeof CREATE_EMPLOYEE_RULES)[number];

export const UPDATE_JOB_RULES = [
  'not_found',
  'employee_exited',
  'emp_code_taken',
  'department_not_found',
  'location_not_found',
  'manager_self',
  'manager_not_active',
  'manager_cycle',
  'birth_date_invalid',
] as const;
export type UpdateJobRule = (typeof UPDATE_JOB_RULES)[number];

export const EXIT_REASONS = [
  ExitReason.Resigned,
  ExitReason.EndOfContract,
  ExitReason.LetGo,
  ExitReason.Other,
] as const;

/** HR's private note on an exit. Same limit as the database's check. */
export const EXIT_NOTE_MAX = 1000;

export const OFFBOARD_RULES = [
  'not_found',
  'employee_exited',
  'cannot_offboard_self',
  'last_day_before_join',
  'note_too_long',
  'reports_need_manager',
  'manager_not_active',
  'reports_to_in_team',
] as const;
export type OffboardRule = (typeof OFFBOARD_RULES)[number];

export const CANCEL_OFFBOARDING_RULES = ['not_found', 'not_leaving'] as const;

export const SEND_INVITE_RULES = ['not_found', 'already_joined'] as const;
export type SendInviteRule = (typeof SEND_INVITE_RULES)[number];

export const EMPLOYEE_ENDPOINTS = {
  list: '/api/v1/employees',
  formOptions: '/api/v1/employees/form-options',
  detail: (id: string) => `/api/v1/employees/${id}`,
  history: (id: string) => `/api/v1/employees/${id}/history`,
} as const;

export interface EmployeeListFilters {
  stage: EmployeeStage;
  search: string;
  departmentId: string;
  locationId: string;
}

export const employeeKeys = {
  all: ['employees'] as const,
  list: (filters: EmployeeListFilters) => [...employeeKeys.all, 'list', filters] as const,
  formOptions: () => [...employeeKeys.all, 'form-options'] as const,
  detail: (id: string) => [...employeeKeys.all, 'detail', id] as const,
  history: (id: string) => [...employeeKeys.all, 'history', id] as const,
};
