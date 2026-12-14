import 'server-only';
import { createHandler } from '@/server/http/handler';
import { DirectoryQuerySchema, ProfileParamsSchema } from '../schemas/people.schema';
import { peopleRepository } from './people.repository';

export const getDirectoryHandler = createHandler({
  query: DirectoryQuerySchema,
  run: ({ session, query }) => peopleRepository.listDirectory(session.userId, query),
});

export const getProfileHandler = createHandler({
  params: ProfileParamsSchema,
  run: ({ session, params }) => peopleRepository.getProfile(session.userId, params.id),
});

export const getOptionsHandler = createHandler({
  run: ({ session }) => peopleRepository.listOptions(session.userId),
});
