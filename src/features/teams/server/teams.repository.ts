import 'server-only';
import { z } from 'zod';
import { callFn, execFn } from '@/server/db/call';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';
import {
  CandidateRowSchema,
  MovedRowSchema,
  SavedTeamRowSchema,
  TeamMemberRowSchema,
  TeamRowSchema,
  TeamSummaryRowSchema,
  UnassignedRowSchema,
  type Candidate,
  type SetMembersInput,
  type TeamDetail,
  type TeamFormValues,
  type TeamsOverview,
} from '../schemas/teams.schema';

const DepartmentRowSchema = z.object({ id: z.uuid(), name: z.string() });

export const teamsRepository = {
  /** canManage comes from the viewer's roles; the SQL checks team.manage on every change. */
  async list(actorId: string, canManage: boolean): Promise<TeamsOverview> {
    const today = todayIn(APP_TIME_ZONE);
    const [teams, unassigned, departments] = await Promise.all([
      callFn('team_list', [actorId, today], TeamSummaryRowSchema),
      canManage ? callFn('team_list_unassigned', [actorId, today], UnassignedRowSchema) : [],
      canManage ? callFn('team_departments', [actorId], DepartmentRowSchema) : [],
    ]);
    return { teams, canManage, unassigned, departments };
  },

  /** null: no such team (the route answers 404). */
  async get(actorId: string, teamId: string): Promise<TeamDetail | null> {
    const today = todayIn(APP_TIME_ZONE);
    const [[team], members] = await Promise.all([
      callFn('team_get', [actorId, teamId], TeamRowSchema),
      callFn('team_list_members', [actorId, teamId, today], TeamMemberRowSchema),
    ]);
    if (!team) return null;
    const [teams, departments] = team.can_manage
      ? await Promise.all([
          callFn('team_list', [actorId, today], TeamSummaryRowSchema),
          callFn('team_departments', [actorId], DepartmentRowSchema),
        ])
      : [[], []];
    return {
      id: team.id,
      name: team.name,
      description: team.description,
      departmentId: team.department_id,
      department: team.department,
      leadId: team.lead_id,
      canManage: team.can_manage,
      members,
      otherTeams: teams
        .filter((t) => t.id !== team.id)
        .map((t) => ({ id: t.id, name: t.name, department: t.department })),
      departments,
    };
  },

  candidates(actorId: string): Promise<Candidate[]> {
    return callFn('team_list_candidates', [actorId], CandidateRowSchema);
  },

  async save(actorId: string, input: TeamFormValues): Promise<{ teamId: string }> {
    const [row] = await callFn(
      'team_save',
      [
        actorId,
        input.teamId || null,
        input.name,
        input.departmentId,
        input.leadId || null,
        input.description || null,
      ],
      SavedTeamRowSchema,
    );
    if (!row) throw new Error('team_save returned no row');
    return { teamId: row.team_id };
  },

  remove(actorId: string, teamId: string): Promise<void> {
    return execFn('team_delete', [actorId, teamId]);
  },

  async setMembers(actorId: string, input: SetMembersInput): Promise<{ moved: number }> {
    const [row] = await callFn(
      'team_set_members',
      [actorId, input.teamId || null, input.employeeIds],
      MovedRowSchema,
    );
    return { moved: row?.moved ?? 0 };
  },
};
