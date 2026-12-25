import { RoleKey } from '@/shared/enums/role-key.enum';
import { ProjectStatus } from '../enums/projects.enums';

/** Who sees "New project". A friendly gate: the real one is project.create in SQL. */
export const PROJECT_CREATE_ROLES: readonly RoleKey[] = [
  RoleKey.Manager,
  RoleKey.Hr,
  RoleKey.Admin,
];

/** Who sees the Allocation page. The real gate is project.allocation.read in SQL. */
export const ALLOCATION_ROLES: readonly RoleKey[] = [RoleKey.Manager, RoleKey.Hr, RoleKey.Ceo];
/** Who can switch it to everyone in the company (project.allocation.read for all). */
export const ALLOCATION_COMPANY_ROLES: readonly RoleKey[] = [RoleKey.Hr, RoleKey.Ceo];

/** Under this, someone has room for more work. */
export const ROOM_FOR_MORE = 50;

/** Two to six capitals or digits, starting with a letter: NVA, WEB27. */
export const PROJECT_CODE_PATTERN = /^[A-Z][A-Z0-9]{1,5}$/;
export const PROJECT_CODE_MAX = 6;
export const PROJECT_NAME_MAX = 80;
export const PROJECT_DESCRIPTION_MAX = 300;
export const PROJECT_CLIENT_MAX = 80;
export const MEMBER_ROLE_MAX = 40;
export const MILESTONE_NAME_MAX = 80;

/** A share of someone's week, in steps of 5%. */
export const ALLOCATION_MIN = 5;
export const ALLOCATION_MAX = 100;
export const ALLOCATION_STEP = 5;
/** What a new lead or member starts with in the forms. */
export const ALLOCATION_DEFAULT = 50;
/** Over this, someone's week is more than full: warned, never refused. */
export const FULL_WEEK = 100;

/** Faces on a project card before the count. */
export const PROJECT_FACES_SHOWN = 5;

/** Projects that count towards someone's week. Keep in step with project_allocation in SQL. */
export const COUNTED_STATUSES: readonly ProjectStatus[] = [
  ProjectStatus.Planning,
  ProjectStatus.Active,
];

export const PROJECTS_ENDPOINTS = {
  list: '/api/v1/projects',
  project: (id: string) => `/api/v1/projects/${id}`,
  candidates: '/api/v1/projects/candidates',
  mine: '/api/v1/projects/mine',
  person: (id: string) => `/api/v1/projects/person/${id}`,
  allocation: '/api/v1/projects/allocation',
} as const;

export const projectKeys = {
  all: ['projects'] as const,
  list: () => [...projectKeys.all, 'list'] as const,
  project: (id: string) => [...projectKeys.all, 'project', id] as const,
  candidates: () => [...projectKeys.all, 'candidates'] as const,
  mine: () => [...projectKeys.all, 'mine'] as const,
  person: (id: string) => [...projectKeys.all, 'person', id] as const,
  allocation: (view: string) => [...projectKeys.all, 'allocation', view] as const,
};

/** Codes project_save can raise. Keep in sync with the SQL. */
export const SAVE_PROJECT_RULES = [
  'code_invalid',
  'code_taken',
  'name_invalid',
  'name_taken',
  'description_too_long',
  'client_too_long',
  'billable_needs_client',
  'dates_invalid',
  'lead_required',
  'lead_not_active',
  'lead_not_member',
  'lead_allocation_invalid',
  'not_found',
] as const;

/** Codes project_member_save can raise. */
export const SAVE_MEMBER_RULES = [
  'not_found',
  'project_completed',
  'role_invalid',
  'allocation_invalid',
  'employee_not_active',
  'joined_on_required',
] as const;

/** Codes project_member_remove can raise. */
export const REMOVE_MEMBER_RULES = ['not_found', 'lead_cannot_leave', 'not_member'] as const;

/** Codes project_milestone_save and project_milestone_delete can raise. */
export const SAVE_MILESTONE_RULES = [
  'not_found',
  'name_invalid',
  'due_required',
  'milestone_not_found',
] as const;
export const DELETE_MILESTONE_RULES = ['not_found', 'milestone_not_found'] as const;
