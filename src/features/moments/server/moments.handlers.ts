import 'server-only';
import { createHandler } from '@/server/http/handler';
import { FeedQuerySchema, MomentIdParamsSchema } from '../schemas/moment.schema';
import { momentsRepository } from './moments.repository';

export const getFeedHandler = createHandler({
  query: FeedQuerySchema,
  run: ({ session, query }) =>
    momentsRepository.listFeed(
      session.userId,
      query.filter,
      query.topic ?? null,
      query.before && query.beforeId ? { createdAt: query.before, id: query.beforeId } : null,
    ),
});

export const getRailHandler = createHandler({
  run: ({ session }) => momentsRepository.getRail(session.userId),
});

export const getComposerHandler = createHandler({
  run: ({ session }) => momentsRepository.getComposerOptions(session.userId),
});

export const getMomentHandler = createHandler({
  params: MomentIdParamsSchema,
  run: ({ session, params }) => momentsRepository.getMoment(session.userId, params.id),
});

export const getCommentsHandler = createHandler({
  params: MomentIdParamsSchema,
  run: ({ session, params }) => momentsRepository.listComments(session.userId, params.id),
});
