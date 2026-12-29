import 'server-only';
import { createHandler } from '@/server/http/handler';
import { ANNOUNCEMENT_MANAGE_ROLES } from '../constants/announcements.constants';
import { IdParamsSchema, ListQuerySchema, ReachQuerySchema } from '../schemas/announcements.schema';
import { decodeGroups } from '../utils/announcements.utils';
import { announcementsRepository } from './announcements.repository';

export const listHandler = createHandler({
  query: ListQuerySchema,
  run: ({ session, query }) =>
    announcementsRepository.list(
      session.userId,
      query.filter ?? 'current',
      ANNOUNCEMENT_MANAGE_ROLES.some((role) => session.roles.includes(role)),
    ),
});

export const bannerHandler = createHandler({
  run: ({ session }) => announcementsRepository.banner(session.userId),
});

export const optionsHandler = createHandler({
  run: ({ session }) => announcementsRepository.options(session.userId),
});

export const reachHandler = createHandler({
  query: ReachQuerySchema,
  run: ({ session, query }) =>
    announcementsRepository.reach(session.userId, decodeGroups(query.groups)),
});

export const waitingHandler = createHandler({
  params: IdParamsSchema,
  run: ({ session, params }) => announcementsRepository.waiting(session.userId, params.id),
});
