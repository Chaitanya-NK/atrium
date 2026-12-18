import { RoleKey } from '@/shared/enums/role-key.enum';

/** Who sees the team tools. A friendly gate: the real one is team.manage in SQL. */
export const TEAM_MANAGE_ROLES: readonly RoleKey[] = [RoleKey.Hr, RoleKey.Admin];

export const TEAM_NAME_MAX = 60;
export const TEAM_DESCRIPTION_MAX = 200;
/** Faces on a team card before the count. */
export const TEAM_FACES_SHOWN = 5;

export const TEAMS_ENDPOINTS = {
  list: '/api/v1/teams',
  team: (id: string) => `/api/v1/teams/${id}`,
  candidates: '/api/v1/teams/candidates',
} as const;

export const teamKeys = {
  all: ['teams'] as const,
  list: () => [...teamKeys.all, 'list'] as const,
  team: (id: string) => [...teamKeys.all, 'team', id] as const,
  candidates: () => [...teamKeys.all, 'candidates'] as const,
};

/** Codes team_save can raise. Keep in sync with the SQL. */
export const SAVE_TEAM_RULES = [
  'name_invalid',
  'name_taken',
  'description_too_long',
  'department_not_found',
  'lead_not_active',
  'employee_not_found',
  'not_found',
] as const;
export type SaveTeamRule = (typeof SAVE_TEAM_RULES)[number];

export const DELETE_TEAM_RULES = ['not_found'] as const;

/** Codes team_set_members can raise. */
export const SET_MEMBERS_RULES = ['not_found', 'nobody_chosen', 'employee_not_found'] as const;
