import { useFormatter, useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { DATE_ONLY_TIME_ZONE, parseDateOnly, todayIn } from '@/shared/utils/date.utils';
import { WEEK_STATUS_CLASS } from '../constants/people.constants';
import { WeekDayStatus } from '../enums/profile.enums';
import type { WeekDay } from '../schemas/people.schema';
import { ProfileSectionCard } from './profile-section-card';

interface ThisWeekCardProps {
  week: WeekDay[];
  officeTimeZone: string;
}

/** Monday to Friday: working, on leave, or a holiday. Today is outlined. */
export function ThisWeekCard({ week, officeTimeZone }: ThisWeekCardProps) {
  const t = useTranslations('people.week');
  const format = useFormatter();
  const today = todayIn(officeTimeZone);
  const weekday = (date: string) =>
    format.dateTime(parseDateOnly(date), { weekday: 'short', timeZone: DATE_ONLY_TIME_ZONE });
  const away = week
    .filter((day) => day.status === WeekDayStatus.Leave)
    .map((day) => weekday(day.date));

  return (
    <ProfileSectionCard title={t('title')}>
      <ol className="grid grid-cols-5 gap-1.5 text-center text-[11px]">
        {week.map((day) => {
          const isToday = day.date === today;
          return (
            <li
              key={day.date}
              className="flex flex-col gap-1.5"
              aria-current={isToday ? 'date' : undefined}
            >
              <span className={isToday ? 'text-accent font-medium' : 'text-subtle'}>
                {weekday(day.date)}
              </span>
              <span
                title={day.label ?? undefined}
                className={cn(
                  'flex h-7 items-center justify-center rounded-lg',
                  WEEK_STATUS_CLASS[day.status],
                  isToday && 'ring-accent ring-1',
                )}
              >
                {t(day.status)}
              </span>
            </li>
          );
        })}
      </ol>
      {away.length > 0 ? (
        <p className="text-subtle text-xs">
          {t('out', { days: format.list(away, { type: 'conjunction' }) })}
        </p>
      ) : null}
    </ProfileSectionCard>
  );
}
