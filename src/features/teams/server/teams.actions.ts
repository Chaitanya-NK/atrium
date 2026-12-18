'use server';

import { createAction } from '@/server/actions/action';
import {
  DELETE_TEAM_RULES,
  SAVE_TEAM_RULES,
  SET_MEMBERS_RULES,
} from '../constants/teams.constants';
import { DeleteTeamSchema, SetMembersSchema, teamFormSchema } from '../schemas/teams.schema';
import { teamsRepository } from './teams.repository';

// The browser shows translated messages; here only the rules matter.
export const saveTeamAction = createAction({
  input: teamFormSchema({
    nameRequired: 'nameRequired',
    nameTooLong: 'nameTooLong',
    departmentRequired: 'departmentRequired',
    descriptionTooLong: 'descriptionTooLong',
  }),
  rules: SAVE_TEAM_RULES,
  run: ({ session, input }) => teamsRepository.save(session.userId, input),
});

export const deleteTeamAction = createAction({
  input: DeleteTeamSchema,
  rules: DELETE_TEAM_RULES,
  run: ({ session, input }) => teamsRepository.remove(session.userId, input.teamId),
});

export const setMembersAction = createAction({
  input: SetMembersSchema,
  rules: SET_MEMBERS_RULES,
  run: ({ session, input }) => teamsRepository.setMembers(session.userId, input),
});
