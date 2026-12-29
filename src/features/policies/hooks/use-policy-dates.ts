'use client';

import { useFormatter } from 'next-intl';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';

const DAY = { day: 'numeric', month: 'short', year: 'numeric' } as const;

/** "20 Dec 2026" for a timestamp or a 'YYYY-MM-DD'. */
export function usePolicyDates() {
  const format = useFormatter();
  return {
    at: (iso: string) => format.dateTime(new Date(iso), DAY),
    day: (dateOnly: string) =>
      format.dateTime(parseDateOnly(dateOnly), { ...DAY, timeZone: DATE_ONLY_TIME_ZONE }),
    time: (iso: string) => format.dateTime(new Date(iso), { hour: '2-digit', minute: '2-digit' }),
  };
}
