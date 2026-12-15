import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { ROUTES } from '@/shared/constants/routes';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import type { HomeSummary } from '../schemas/home.schema';
import { PersonAvatar } from '@/features/people';

interface OutTodayProps {
  people: HomeSummary['outToday'];
}

export function OutToday({ people }: OutTodayProps) {
  const t = useTranslations('home');
  const format = useFormatter();

  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
      <h2 className="text-sm font-medium">{t('outToday')}</h2>
      {people.length === 0 ? (
        <p className="text-muted text-sm">{t('nobodyOut')}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {people.map((person) => (
            <li key={person.id}>
              <Link
                href={ROUTES.person(person.id)}
                className="hover:bg-surface-raised flex items-center gap-3 rounded-xl p-2"
              >
                <PersonAvatar id={person.id} name={person.name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{person.name}</span>
                  <span className="text-muted block truncate text-xs">{person.title}</span>
                </span>
                <span className="text-subtle text-xs">
                  {t('until', {
                    date: format.dateTime(parseDateOnly(person.until), {
                      day: 'numeric',
                      month: 'short',
                      timeZone: DATE_ONLY_TIME_ZONE,
                    }),
                  })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
