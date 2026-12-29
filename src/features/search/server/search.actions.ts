'use server';

import { createAction } from '@/server/actions/action';
import { AddRecentSchema } from '../schemas/search.schema';
import { searchRepository } from './search.repository';

export const addRecentAction = createAction({
  input: AddRecentSchema,
  rules: [],
  run: ({ session, input }) => searchRepository.addRecent(session.userId, input),
});
