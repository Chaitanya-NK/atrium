'use server';

import { createAction } from '@/server/actions/action';
import { PROFILE_UPDATE_RULES } from '../constants/people.constants';
import { EditProfileSchema } from '../schemas/people.schema';
import { peopleRepository } from './people.repository';

export const updateMyProfileAction = createAction({
  input: EditProfileSchema,
  rules: PROFILE_UPDATE_RULES,
  run: ({ session, input }) => peopleRepository.updateMine(session.userId, input),
});
