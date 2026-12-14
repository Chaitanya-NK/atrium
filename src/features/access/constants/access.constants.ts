import { RoleKey } from '@/shared/enums/role-key.enum';
import { AccessTab } from '../enums/access.enums';

/** Who may open the page. The database is the real guard; this just avoids a useless screen. */
export const ACCESS_READ_ROLES = [RoleKey.Admin, RoleKey.Hr] as const;

/** Every user keeps this role; the dialog shows it locked. */
export const BASE_ROLE = RoleKey.Employee;

export const ACCESS_TABS = [AccessTab.People, AccessTab.Permissions, AccessTab.Activity] as const;

export const SET_ROLES_RULES = [
  'not_found',
  'unknown_role',
  'employee_required',
  'own_admin',
  'last_admin',
] as const;
export type SetRolesRule = (typeof SET_ROLES_RULES)[number];

export const ACCESS_ENDPOINTS = {
  people: '/api/v1/access/people',
  overview: '/api/v1/access/overview',
} as const;

export const accessKeys = {
  all: ['access'] as const,
  people: (search: string) => [...accessKeys.all, 'people', search] as const,
  overview: () => [...accessKeys.all, 'overview'] as const,
};
