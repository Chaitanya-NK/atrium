import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { Avatar } from '@kineticui/ui';
import { ROUTES } from '@/shared/constants/routes';
import { addDaysToDateOnly, DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { CelebrationKind } from '../enums/moment.enums';
import type { Celebration } from '../schemas/moment.schema';
import { RailCard } from './rail-card';
import { firstName } from '@/shared/utils/string.utils';
import { avatarColor } from '@/shared/utils/avatar.utils';
import { GiftIcon } from '@kineticui/icons';

const ACTION_KEY = {
  [CelebrationKind.Birthday]: 'wish',
  [CelebrationKind.Anniversary]: 'cheer',
  [CelebrationKind.NewJoiner]: 'welcome',
} as const;

interface CelebrationsCardProps {
  celebrations: Celebration[];
  today: string;
}

export function CelebrationsCard({ celebrations, today }: CelebrationsCardProps) {
  const t = useTranslations('moments.rail');
  const format = useFormatter();
  const tomorrow = addDaysToDateOnly(today, 1);

  function label(c: Celebration): string {
    switch (c.kind) {
      case CelebrationKind.Birthday:
        return t('birthday', { name: c.name });
      case CelebrationKind.Anniversary:
        return t('anniversary', { name: firstName(c.name), years: c.years ?? 0 });
      case CelebrationKind.NewJoiner:
        if (c.onDate === today) return t('joinsToday', { name: c.name });
        if (c.onDate === tomorrow) return t('joinsTomorrow', { name: c.name });
        return t('joinsOn', {
          name: c.name,
          date: format.dateTime(parseDateOnly(c.onDate), {
            day: 'numeric',
            month: 'short',
            timeZone: DATE_ONLY_TIME_ZONE,
          }),
        });
    }
  }

  return (
    <RailCard title={t('today')} icon={<GiftIcon size={16} className="text-accent" />}>
      {celebrations.length === 0 ? (
        <p className="text-muted text-sm">{t('nothingToday')}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {celebrations.map((c) => (
            <li key={`${c.kind}-${c.employeeId}`} className="flex items-center gap-2.5">
              <Avatar alt={c.name} size="sm" color={avatarColor(c.employeeId)} />
              <span className="min-w-0 flex-1 truncate text-[13px]">{label(c)}</span>
              <Link
                href={ROUTES.person(c.employeeId)}
                className="border-border hover:bg-surface-raised shrink-0 rounded-lg border px-2.5 py-1 text-xs"
              >
                {t(ACTION_KEY[c.kind])}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </RailCard>
  );
}
