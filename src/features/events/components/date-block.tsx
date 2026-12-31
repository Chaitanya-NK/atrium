'use client';

import { useFormatter } from 'next-intl';
import { cn } from '@kineticui/core';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';

/** The calendar-page date on an event card: JAN / 8 / Fri. */
export function DateBlock({ iso, muted }: { iso: string; muted?: boolean }) {
  const format = useFormatter();
  const d = new Date(iso);
  const part = (o: { month?: 'short'; day?: 'numeric'; weekday?: 'short' }) =>
    format.dateTime(d, { ...o, timeZone: APP_TIME_ZONE });
  return (
    <span className="border-border bg-surface-raised flex w-14 shrink-0 flex-col items-center rounded-xl border py-2">
      <span
        className={cn('font-mono text-[11px] uppercase', muted ? 'text-subtle' : 'text-accent')}
      >
        {part({ month: 'short' })}
      </span>
      <span className="font-display text-xl font-semibold">{part({ day: 'numeric' })}</span>
      <span className="text-subtle text-[11px]">{part({ weekday: 'short' })}</span>
    </span>
  );
}
