import 'server-only';
import { createHandler } from '@/server/http/handler';
import {
  DirectoryQuerySchema,
  EmployeeIdParamsSchema,
  ProfileParamsSchema,
} from '../schemas/people.schema';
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

export const getMyProfileHandler = createHandler({
  run: ({ session }) => peopleRepository.getMine(session.userId),
});

export const getProfileAboutHandler = createHandler({
  params: EmployeeIdParamsSchema,
  run: ({ session, params }) => peopleRepository.getAbout(session.userId, params.id),
});
