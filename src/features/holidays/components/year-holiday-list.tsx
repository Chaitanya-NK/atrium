import { useFormatter, useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import type { CalendarEntry } from '../schemas/calendar.schema';

interface YearHolidayListProps {
  year: number;
  today: string;
  holidays: CalendarEntry[];
}

export function YearHolidayList({ year, today, holidays }: YearHolidayListProps) {
  const t = useTranslations('holidays');
  const format = useFormatter();

  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
      <h2 className="text-sm font-medium">{t('yearList', { year })}</h2>
      {holidays.length === 0 ? (
        <p className="text-muted text-sm">{t('none')}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {holidays.map((h) => (
            <li
              key={h.id}
              className={cn(
                'flex items-baseline gap-3 rounded-lg px-2 py-1.5',
                h.start < today && 'opacity-40',
              )}
            >
              <span className="text-subtle w-20 shrink-0 font-mono text-xs">
                {format.dateTime(parseDateOnly(h.start), {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                  timeZone: DATE_ONLY_TIME_ZONE,
                })}
              </span>
              <span className="text-sm">{h.title}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
