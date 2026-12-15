import { useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { WEEK_STATUS_CLASS } from '../constants/people.constants';
import { WeekDayStatus } from '../enums/profile.enums';
import type { WeekDay } from '../schemas/people.schema';

/** "Working today" / "On leave today" / "Holiday · Diwali", next to the name. */
export function TodayPill({ day }: { day: WeekDay }) {
  const t = useTranslations('people.profile.today');
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs',
        WEEK_STATUS_CLASS[day.status],
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {day.status === WeekDayStatus.Holiday
        ? t('holiday', { name: day.label ?? '' })
        : t(day.status)}
    </span>
  );
}
