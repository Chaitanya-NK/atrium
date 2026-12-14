'use server';

import { createAction } from '@/server/actions/action';
import { SET_ROLES_RULES } from '../constants/access.constants';
import { SetRolesSchema } from '../schemas/access.schema';
import { accessRepository } from './access.repository';

export const setRolesAction = createAction({
  input: SetRolesSchema,
  rules: SET_ROLES_RULES,
  run: ({ session, input }) => accessRepository.setRoles(session.userId, input),
});
