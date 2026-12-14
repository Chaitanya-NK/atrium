import 'server-only';
import { createHandler } from '@/server/http/handler';
import { PeopleQuerySchema } from '../schemas/access.schema';
import { accessRepository } from './access.repository';

export const getPeopleHandler = createHandler({
  query: PeopleQuerySchema,
  run: ({ session, query }) => accessRepository.listPeople(session.userId, query.search ?? null),
});

export const getOverviewHandler = createHandler({
  run: ({ session }) => accessRepository.getOverview(session.userId),
});
