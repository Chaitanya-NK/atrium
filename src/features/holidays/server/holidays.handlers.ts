import 'server-only';
import { createHandler } from '@/server/http/handler';
import { CalendarQuerySchema } from '../schemas/calendar.schema';
import { holidaysRepository } from './holidays.repository';

export const getCalendarHandler = createHandler({
  query: CalendarQuerySchema,
  run: ({ session, query }) => holidaysRepository.listCalendar(session.userId, query.year),
});
