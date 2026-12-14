import { z } from 'zod';
import { httpClient } from '@/shared/lib/http-client';
import { HOLIDAY_ENDPOINTS } from '../constants/holidays.constants';
import { CalendarEntrySchema } from '../schemas/calendar.schema';

export const holidaysApi = {
  getCalendar: (year: number) =>
    httpClient.get(HOLIDAY_ENDPOINTS.calendar, { year }, z.array(CalendarEntrySchema)),
};
