'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { TODAY_STATUS_CLASS } from '../constants/org.constants';
import { TodayStatus } from '../enums/org.enums';

/** Where someone is today; any feature's shape with these three fields. */
export interface TodayLike {
  status: `${TodayStatus}`;
  label: string | null;
  until: string | null;
}

/** "In", "On leave till 21 Dec" or "Holiday · Christmas". */
export function TodayBadge({ today }: { today: TodayLike }) {
  const t = useTranslations('org.today');
  const format = useFormatter();

  let label: string;
  if (today.status === TodayStatus.Holiday) {
    label = t('holiday', { name: today.label ?? '' });
  } else if (today.status === TodayStatus.Leave && today.until) {
    label = t('leaveUntil', {
      date: format.dateTime(parseDateOnly(today.until), {
        day: 'numeric',
        month: 'short',
        timeZone: DATE_ONLY_TIME_ZONE,
      }),
    });
  } else {
    label = t(today.status);
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs whitespace-nowrap',
        TODAY_STATUS_CLASS[today.status as TodayStatus],
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}
