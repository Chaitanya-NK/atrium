import 'server-only';
import { createHandler } from '@/server/http/handler';
import { PeopleQuerySchema } from '../schemas/search.schema';
import { searchRepository } from './search.repository';

export const peopleHandler = createHandler({
  query: PeopleQuerySchema,
  run: ({ session, query }) => searchRepository.people(session.userId, query.q),
});

export const recordsHandler = createHandler({
  query: PeopleQuerySchema,
  run: ({ session, query }) => searchRepository.records(session.userId, query.q),
});

export const suggestionsHandler = createHandler({
  run: ({ session }) => searchRepository.suggestions(session.userId),
});

export const recentHandler = createHandler({
  run: ({ session }) => searchRepository.recent(session.userId),
});
