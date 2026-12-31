import 'server-only';
import { createHandler } from '@/server/http/handler';
import { IdParamsSchema, InboxQuerySchema, StatsQuerySchema } from '../schemas/concerns.schema';
import { concernsRepository } from './concerns.repository';

export const mineHandler = createHandler({
  run: ({ session }) => concernsRepository.mine(session.userId),
});

export const inboxHandler = createHandler({
  query: InboxQuerySchema,
  run: ({ session, query }) => concernsRepository.inbox(session.userId, query.tab),
});

export const handlerCaseHandler = createHandler({
  params: IdParamsSchema,
  run: ({ session, params }) => concernsRepository.handlerCase(session.userId, params.id),
});

export const statsHandler = createHandler({
  query: StatsQuerySchema,
  run: ({ session, query }) => concernsRepository.stats(session.userId, query.year),
});
