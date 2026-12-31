import 'server-only';
import { sendDueAnnouncements } from '@/server/announcements/send-due';
import { createHandler } from '@/server/http/handler';
import { runSurveys } from '@/server/surveys/run-job';
import { ListQuerySchema } from '../schemas/notifications.schema';
import { notificationsRepository } from './notifications.repository';

export const listHandler = createHandler({
  query: ListQuerySchema,
  run: async ({ session, query }) => {
    // Everyone's bell checks every minute: a scheduled announcement goes out on the first check
    // after its time, and a survey round on the first check of its day.
    if (query.bell === '1') {
      await sendDueAnnouncements();
      await runSurveys();
    }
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
