import 'server-only';
import { createHandler } from '@/server/http/handler';
import { TEAM_MANAGE_ROLES } from '../constants/teams.constants';
import { TeamParamsSchema } from '../schemas/teams.schema';
import { teamsRepository } from './teams.repository';

export const listTeamsHandler = createHandler({
  run: ({ session }) =>
    teamsRepository.list(
      session.userId,
      TEAM_MANAGE_ROLES.some((role) => session.roles.includes(role)),
    ),
});

export const getTeamHandler = createHandler({
  params: TeamParamsSchema,
  run: ({ session, params }) => teamsRepository.get(session.userId, params.id),
});

export const listCandidatesHandler = createHandler({
  run: async ({ session }) => ({ people: await teamsRepository.candidates(session.userId) }),
});
