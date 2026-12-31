'use client';

import { useTranslations } from 'next-intl';
import { Skeleton } from '@kineticui/ui';
import { PersonAvatar } from '@/features/people';
import { useWhosIn } from '../hooks/use-booking';

/** Teammates and department colleagues in the office on the day, and how many people in all. */
export function WhosInCard({
  locationId,
  day,
  dayLabel,
}: {
  locationId: string;
  day: string;
  dayLabel: string;
}) {
  const t = useTranslations('booking.whosIn');
  const tb = useTranslations('booking');
  const query = useWhosIn(locationId, day);
  const people = query.data?.people ?? [];
  const team = people.filter((p) => p.sameTeam);
  const others = people.filter((p) => !p.sameTeam);

  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
      <div className="flex items-baseline gap-2">
        <h2 className="text-subtle flex-1 font-mono text-[10px] tracking-widest uppercase">
          {t('title', { day: dayLabel })}
        </h2>
        <span className="text-subtle text-xs">{t('total', { count: query.data?.total ?? 0 })}</span>
      </div>
      {query.isPending ? (
        <Skeleton className="h-16 rounded-xl" />
      ) : people.length === 0 ? (
        <p className="text-subtle text-sm">{t('nobody')}</p>
      ) : (
        [
          [t('team'), team],
          [t('department'), others],
        ].map(([label, list]) =>
          (list as typeof people).length > 0 ? (
            <div key={label as string} className="flex flex-col gap-2">
              <span className="text-subtle text-xs">{label as string}</span>
              <ul className="flex flex-wrap gap-2">
                {(list as typeof people).map((p) => (
                  <li
                    key={p.id}
                    className="bg-surface-raised flex items-center gap-2 rounded-full py-1 ps-1 pe-3 text-sm"
                  >
                    <PersonAvatar id={p.id} name={p.name} size="sm" />
                    {p.name.split(' ')[0]}
                    <span className="text-subtle font-mono text-[11px]">
                      {p.desk}
                      {p.part !== 'day' ? ` · ${tb(`partsShort.${p.part}`)}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null,
        )
      )}
    </section>
  );
}
