import type { ReactNode } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { BuildingIcon, CalendarIcon, GiftIcon, HomeIcon, UsersIcon } from '@kineticui/icons';
import {
  DATE_ONLY_TIME_ZONE,
  fullYearsBetween,
  parseDateOnly,
  parseMonthDay,
  todayIn,
} from '@/shared/utils/date.utils';

function Fact({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="border-border bg-surface-raised flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs whitespace-nowrap">
      <span aria-hidden className="text-subtle [&_svg]:size-3.5">
        {icon}
      </span>
      {children}
    </li>
  );
}

interface ProfileFactsProps {
  department: string;
  homeCity: string | null;
  office: string;
  desk: string | null;
  joinDate: string;
  /** 'MM-DD', or null when HR hasn't recorded it. */
  birthday: string | null;
  officeTimeZone: string;
}

/** One line of chips: team, home, office and desk, and how long they've been here. */
export function ProfileFacts({
  department,
  homeCity,
  office,
  desk,
  joinDate,
  birthday,
  officeTimeZone,
}: ProfileFactsProps) {
  const t = useTranslations('people.profile.facts');
  const tc = useTranslations('people.card');
  const format = useFormatter();
  const joined = format.dateTime(parseDateOnly(joinDate), {
    month: 'short',
    year: 'numeric',
    timeZone: DATE_ONLY_TIME_ZONE,
  });
  const years = fullYearsBetween(joinDate, todayIn(officeTimeZone));

  return (
    <ul className="flex flex-wrap gap-2" aria-label={t('label')}>
      <Fact icon={<UsersIcon />}>{department}</Fact>
      {homeCity ? <Fact icon={<HomeIcon />}>{homeCity}</Fact> : null}
      <Fact icon={<BuildingIcon />}>
        {t('office', { office })}
        {desk ? ` · ${tc('desk', { desk })}` : ''}
      </Fact>
      <Fact icon={<CalendarIcon />}>{t('joined', { date: joined, years })}</Fact>
      {birthday ? (
        <Fact icon={<GiftIcon className="text-accent" />}>
          {t('birthday', {
            date: format.dateTime(parseMonthDay(birthday), {
              day: 'numeric',
              month: 'short',
              timeZone: DATE_ONLY_TIME_ZONE,
            }),
          })}
        </Fact>
      ) : null}
    </ul>
  );
}
