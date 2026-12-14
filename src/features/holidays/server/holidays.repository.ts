import 'server-only';
import { callFn } from '@/server/db/call';
import { CALENDAR_YEARS_LOADED } from '../constants/holidays.constants';
import { CalendarRowSchema, type CalendarEntry } from '../schemas/calendar.schema';

export const holidaysRepository = {
  listCalendar(actorId: string, year: number): Promise<CalendarEntry[]> {
    const from = `${year}-01-01`;
    const to = `${year + CALENDAR_YEARS_LOADED - 1}-12-31`;
    return callFn('holiday_list_calendar', [actorId, from, to], CalendarRowSchema);
  },
};
