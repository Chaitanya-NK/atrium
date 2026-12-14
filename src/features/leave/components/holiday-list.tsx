import { useFormatter, useTranslations } from 'next-intl';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import type { Holiday } from '../schemas/leave.schema';

interface HolidayListProps {
  holidays: Holiday[];
}

export function HolidayList({ holidays }: HolidayListProps) {
  const t = useTranslations('leave.holidays');
  const format = useFormatter();

  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
      <h2 className="text-sm font-medium">{t('title')}</h2>
      {holidays.length === 0 ? (
        <p className="text-muted text-sm">{t('empty')}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {holidays.map((holiday) => {
            const date = parseDateOnly(holiday.date);
            return (
              <li key={holiday.date} className="flex items-center gap-3">
                <span className="bg-surface-raised flex w-12 flex-col items-center rounded-lg py-1">
                  <span className="text-subtle text-[10px] uppercase">
                    {format.dateTime(date, { month: 'short', timeZone: DATE_ONLY_TIME_ZONE })}
                  </span>
                  <span className="font-display text-lg leading-none font-semibold">
                    {format.dateTime(date, { day: 'numeric', timeZone: DATE_ONLY_TIME_ZONE })}
                  </span>
                </span>
                <span className="flex-1 text-sm">{holiday.name}</span>
                {holiday.isOptional ? (
                  <span className="text-subtle text-xs">{t('optional')}</span>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
