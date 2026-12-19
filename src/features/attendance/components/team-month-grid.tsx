'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { Button } from '@kineticui/ui';
import { ChevronLeftIcon, ChevronRightIcon } from '@kineticui/icons';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { DAY_KIND_CLASS, REMOTE_CLASS } from '../constants/attendance.constants';
import { DayKind, WorkMode } from '../enums/attendance.enums';
import type { TeamDay, TeamMonth } from '../schemas/attendance.schema';

interface TeamMonthGridProps {
  data: TeamMonth;
  today: string;
  onPrevious: () => void;
  onNext: () => void;
}

function squareClass(d: TeamDay): string {
  if ((d.kind === DayKind.Worked || d.kind === DayKind.Open) && d.mode === WorkMode.Remote)
    return REMOTE_CLASS.dot;
  if (d.kind === DayKind.Open) return DAY_KIND_CLASS[DayKind.Worked]!.dot;
  const known = DAY_KIND_CLASS[d.kind];
  if (known) return known.dot;
  if (d.kind === DayKind.Today || d.kind === DayKind.Upcoming) return 'bg-surface-raised';
  return 'bg-transparent'; // weekend, or before they joined
}

/** One row per person, one square per day, coloured like the personal calendar. */
export function TeamMonthGrid({ data, today, onPrevious, onNext }: TeamMonthGridProps) {
  const t = useTranslations('attendance.team');
  const tk = useTranslations('attendance.calendar');
  const format = useFormatter();
  const title = format.dateTime(parseDateOnly(`${data.month}-01`), {
    month: 'long',
    year: 'numeric',
    timeZone: DATE_ONLY_TIME_ZONE,
  });
  const days = data.people[0]?.days.map((d) => d.day) ?? [];
  const label = (d: TeamDay) => {
    if (d.kind === DayKind.Worked || d.kind === DayKind.Open || d.kind === DayKind.Missing) {
      const where = tk(`kind.${d.mode === WorkMode.Remote ? 'remote' : 'office'}`);
      return d.kind === DayKind.Missing ? `${where} · ${tk('kind.missing')}` : where;
    }
    return d.label ?? tk(`kind.${d.kind}`);
  };

  return (
    <section
      aria-label={title}
      className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5"
    >
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={onPrevious} aria-label={tk('previous')}>
          <ChevronLeftIcon size={15} aria-hidden />
        </Button>
        <h2 className="min-w-36 text-center text-sm font-semibold">{title}</h2>
        <Button variant="outline" size="sm" onClick={onNext} aria-label={tk('next')}>
          <ChevronRightIcon size={15} aria-hidden />
        </Button>
      </div>
      {data.people.length === 0 ? (
        <p className="text-subtle text-sm">{t('nobody')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-separate border-spacing-[3px] text-xs">
            <thead>
              <tr>
                <th className="w-44" />
                {days.map((day) => (
                  <th
                    key={day}
                    scope="col"
                    className={cn(
                      'font-normal tabular-nums',
                      day === today ? 'text-accent' : 'text-subtle',
                    )}
                  >
                    {Number(day.slice(8))}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.people.map((person) => (
                <tr key={person.id}>
                  <th scope="row" className="truncate pr-2 text-left text-[13px] font-normal">
                    {person.name}
                  </th>
                  {person.days.map((d) => (
                    <td key={d.day} className="p-0">
                      <span
                        title={`${Number(d.day.slice(8))} · ${label(d)}`}
                        aria-label={`${Number(d.day.slice(8))}: ${label(d)}`}
                        role="img"
                        className={cn('block h-[22px] min-w-[18px] rounded', squareClass(d))}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ul className="text-muted flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {(
          [
            ['office', DAY_KIND_CLASS[DayKind.Worked]!.dot],
            ['remote', REMOTE_CLASS.dot],
            ['leave', DAY_KIND_CLASS[DayKind.Leave]!.dot],
            ['holiday', DAY_KIND_CLASS[DayKind.Holiday]!.dot],
            ['missing', DAY_KIND_CLASS[DayKind.Missing]!.dot],
            ['absent', DAY_KIND_CLASS[DayKind.Absent]!.dot],
          ] as const
        ).map(([key, dot]) => (
          <li key={key} className="flex items-center gap-1.5">
            <span aria-hidden className={cn('size-2 rounded-sm', dot)} />
            {tk(`legend.${key}`)}
          </li>
        ))}
      </ul>
    </section>
  );
}
