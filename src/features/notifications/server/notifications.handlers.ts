import 'server-only';
import { sendDueAnnouncements } from '@/server/announcements/send-due';
import { createHandler } from '@/server/http/handler';
import { ListQuerySchema } from '../schemas/notifications.schema';
import { notificationsRepository } from './notifications.repository';

export const listHandler = createHandler({
  query: ListQuerySchema,
  run: async ({ session, query }) => {
    // Everyone's bell checks every minute: a scheduled announcement goes out on the first check
    // after its time.
    if (query.bell === '1') await sendDueAnnouncements();
    return notificationsRepository.list(
      session.userId,
      query.filter,
      query.before,
      query.limit,
      query.bell === '1',
    );
  },
});

export const countsHandler = createHandler({
  run: ({ session }) => notificationsRepository.counts(session.userId),
});

export const prefsHandler = createHandler({
  run: ({ session }) => notificationsRepository.prefs(session.userId),
});
