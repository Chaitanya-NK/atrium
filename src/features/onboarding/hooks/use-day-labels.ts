'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { daysBetween } from '../utils/onboarding.utils';

/** How onboarding writes days: a date, a countdown to the start, a template's due day. */
export function useDayLabels(today: string) {
  const t = useTranslations('onboarding.days');
  const format = useFormatter();

  return {
    /** Mon 4 Jan */
    date: (value: string) =>
      format.dateTime(parseDateOnly(value), {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: DATE_ONLY_TIME_ZONE,
      }),
    /** in 10 days, tomorrow, today, started 12 days ago */
    countdown: (start: string) => {
      const days = daysBetween(today, start);
      if (days > 0) return t('startsIn', { count: days });
      if (days === 0) return t('startsToday');
      return t('startedAgo', { count: -days });
    },
    /** 7 days before, Day 1, Day 30 */
    templateDue: (dueDays: number) =>
      dueDays < 0 ? t('before', { count: -dueDays }) : t('day', { day: dueDays + 1 }),
  };
}
