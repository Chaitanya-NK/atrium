'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { addDaysToDateOnly, DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';

/** 'YYYY-MM-DD' Monday → "21 Dec – 27 Dec". */
export function useWeekLabel() {
  const t = useTranslations('timesheets');
  const format = useFormatter();
  return (weekStart: string) => {
    const day = (value: string) =>
      format.dateTime(parseDateOnly(value), {
        day: 'numeric',
        month: 'short',
        timeZone: DATE_ONLY_TIME_ZONE,
      });
    return t('weekRange', { from: day(weekStart), to: day(addDaysToDateOnly(weekStart, 6)) });
  };
}
