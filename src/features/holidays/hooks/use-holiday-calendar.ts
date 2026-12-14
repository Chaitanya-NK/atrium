'use client';

import { useQuery } from '@tanstack/react-query';
import { holidaysApi } from '../api/holidays.api';
import { holidayKeys } from '../constants/holidays.constants';

export function useHolidayCalendar(year: number) {
  return useQuery({
    queryKey: holidayKeys.calendar(year),
    queryFn: () => holidaysApi.getCalendar(year),
  });
}
