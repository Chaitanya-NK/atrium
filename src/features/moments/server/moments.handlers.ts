import 'server-only';
import { createHandler } from '@/server/http/handler';
import { FeedQuerySchema } from '../schemas/moment.schema';
import { momentsRepository } from './moments.repository';

export const getFeedHandler = createHandler({
  query: FeedQuerySchema,
  run: ({ session, query }) =>
    momentsRepository.listFeed(
      session.userId,
      query.before && query.beforeId ? { createdAt: query.before, id: query.beforeId } : null,
    ),
});
