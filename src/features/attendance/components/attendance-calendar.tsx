'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { Button } from '@kineticui/ui';
import { ChevronLeftIcon, ChevronRightIcon } from '@kineticui/icons';
import { usePreferences } from '@/shared/components/preferences/user-preferences';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { weekdayOrder } from '@/shared/utils/preferences.utils';
import { DAY_KIND_CLASS, FIXABLE_KINDS, REMOTE_CLASS } from '../constants/attendance.constants';
import { DayKind, FixStatus, WorkMode } from '../enums/attendance.enums';
import type { MonthDay } from '../schemas/attendance.schema';
import { formatMinutes, monthWeeks } from '../utils/attendance.utils';

interface AttendanceCalendarProps {
  month: string;
  days: readonly MonthDay[];
  onPrevious: () => void;
  onNext: () => void;
  /** Past days with something to fix open the fix form. */
  onFix: (day: MonthDay) => void;
}

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

const LEGEND = [
  { key: 'office', dot: DAY_KIND_CLASS[DayKind.Worked]!.dot },
  { key: 'remote', dot: REMOTE_CLASS.dot },
  { key: 'leave', dot: DAY_KIND_CLASS[DayKind.Leave]!.dot },
  { key: 'holiday', dot: DAY_KIND_CLASS[DayKind.Holiday]!.dot },
  { key: 'missing', dot: DAY_KIND_CLASS[DayKind.Missing]!.dot },
  { key: 'absent', dot: DAY_KIND_CLASS[DayKind.Absent]!.dot },
] as const;

export function AttendanceCalendar({
  month,
  days,
  onPrevious,
  onNext,
  onFix,
}: AttendanceCalendarProps) {
  const t = useTranslations('attendance.calendar');
  const format = useFormatter();
  const { weekStart } = usePreferences().preferences;
  const weeks = monthWeeks(days, weekStart);
  const title = format.dateTime(parseDateOnly(`${month}-01`), {
    month: 'long',
    year: 'numeric',
    timeZone: DATE_ONLY_TIME_ZONE,
  });

  return (
    <section
      aria-label={title}
      className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5"
    >
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={onPrevious} aria-label={t('previous')}>
          <ChevronLeftIcon size={15} aria-hidden />
        </Button>
        <h2 className="min-w-36 text-center text-sm font-semibold">{title}</h2>
        <Button variant="outline" size="sm" onClick={onNext} aria-label={t('next')}>
          <ChevronRightIcon size={15} aria-hidden />
        </Button>
      </div>

      <div role="grid" aria-label={title} className="flex flex-col gap-1.5">
        <div role="row" className="grid grid-cols-7 gap-1.5">
          {weekdayOrder(WEEKDAYS, weekStart).map((d) => (
            <span key={d} role="columnheader" className="text-subtle px-1 text-xs">
              {t(`weekdays.${d}`)}
            </span>
          ))}
        </div>
        {weeks.map((week, i) => (
          <div key={i} role="row" className="grid grid-cols-7 gap-1.5">
            {week.map((d, j) =>
              d ? (
                <DayCell key={d.day} day={d} onFix={onFix} />
              ) : (
                <span key={`pad-${j}`} role="gridcell" />
              ),
            )}
          </div>
        ))}
      </div>

      <ul className="text-muted flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {LEGEND.map((l) => (
          <li key={l.key} className="flex items-center gap-1.5">
            <span aria-hidden className={cn('size-2 rounded-full', l.dot)} />
            {t(`legend.${l.key}`)}
          </li>
        ))}
      </ul>
    </section>
  );
}

function DayCell({ day, onFix }: { day: MonthDay; onFix: (day: MonthDay) => void }) {
  const t = useTranslations('attendance.calendar');
  const number = Number(day.day.slice(8));
  const remote =
    day.mode === WorkMode.Remote &&
    (day.kind === DayKind.Worked || day.kind === DayKind.Missing || day.kind === DayKind.Open);
  const style = day.kind === DayKind.Worked && remote ? REMOTE_CLASS : DAY_KIND_CLASS[day.kind];
  const pending = day.fixStatus === FixStatus.Pending;
  const fixable = FIXABLE_KINDS.includes(day.kind) && !pending;
  const quiet =
    day.kind === DayKind.Weekend || day.kind === DayKind.Upcoming || day.kind === DayKind.None;

  let tag: string | null = null;
  if (day.kind === DayKind.Worked) tag = t(remote ? 'kind.remote' : 'kind.office');
  else if (day.kind === DayKind.Holiday || day.kind === DayKind.Leave)
    tag = day.label ?? t(`kind.${day.kind}`);
  else if (day.kind !== DayKind.Upcoming && day.kind !== DayKind.None) tag = t(`kind.${day.kind}`);

  const sub =
    day.kind === DayKind.Worked && day.minutes !== null
      ? formatMinutes(day.minutes)
      : pending
        ? t('fixPending')
        : null;

  const body = (
    <>
      <span className="text-[13px] font-medium">{number}</span>
      {tag ? (
        <span
          className={cn(
            'max-w-full truncate rounded-md px-1.5 py-0.5 text-[11px]',
            style?.chip ?? 'text-subtle',
          )}
        >
          {tag}
        </span>
      ) : null}
      {sub ? <span className="text-subtle text-[11px]">{sub}</span> : null}
    </>
  );
  const box = cn(
    'flex min-h-[72px] flex-col items-start gap-1 rounded-xl border p-2 text-left',
    day.kind === DayKind.Today || day.kind === DayKind.Open ? 'border-accent' : 'border-border',
    quiet ? 'bg-background text-subtle' : 'bg-surface-raised',
  );

  return fixable ? (
    <button
      type="button"
      role="gridcell"
      onClick={() => onFix(day)}
      aria-label={t('fixDay', { day: number })}
      className={cn(
        box,
        'hover:border-border-strong focus-visible:outline-accent cursor-pointer focus-visible:outline-2',
      )}
    >
      {body}
    </button>
  ) : (
    <span role="gridcell" className={box}>
      {body}
    </span>
  );
}
