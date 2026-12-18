import { httpClient } from '@/shared/lib/http-client';
import { TEAMS_ENDPOINTS } from '../constants/teams.constants';
import { CandidatesSchema, TeamDetailSchema, TeamsOverviewSchema } from '../schemas/teams.schema';
import { deleteTeamAction, saveTeamAction, setMembersAction } from '../server/teams.actions';

export const teamsApi = {
  list: () => httpClient.get(TEAMS_ENDPOINTS.list, {}, TeamsOverviewSchema),
  get: (id: string) => httpClient.get(TEAMS_ENDPOINTS.team(id), {}, TeamDetailSchema),
  candidates: () => httpClient.get(TEAMS_ENDPOINTS.candidates, {}, CandidatesSchema),
  save: saveTeamAction,
  remove: deleteTeamAction,
  setMembers: setMembersAction,
};
