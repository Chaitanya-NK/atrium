import 'server-only';
import { createHandler } from '@/server/http/handler';
import { ListQuerySchema } from '../schemas/notifications.schema';
import { notificationsRepository } from './notifications.repository';

export const listHandler = createHandler({
  query: ListQuerySchema,
  run: ({ session, query }) =>
    notificationsRepository.list(
      session.userId,
      query.filter,
      query.before,
      query.limit,
      query.bell === '1',
    ),
});

export const countsHandler = createHandler({
  run: ({ session }) => notificationsRepository.counts(session.userId),
});

export const prefsHandler = createHandler({
  run: ({ session }) => notificationsRepository.prefs(session.userId),
});
