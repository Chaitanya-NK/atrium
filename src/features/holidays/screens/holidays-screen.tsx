'use client';

import type { ComponentProps } from 'react';
import { useTranslations } from 'next-intl';
import { EmptyState, MonthCalendar, Skeleton } from '@kineticui/ui';
import { CalendarIcon } from '@kineticui/icons';
import { localDateFromDateOnly } from '@/shared/utils/date.utils';
import { CalendarLegend } from '../components/calendar-legend';
import { YearHolidayList } from '../components/year-holiday-list';
import { CALENDAR_COLORS } from '../constants/holidays.constants';
import { CalendarEntryKind, CalendarLeaveStatus } from '../enums/calendar.enums';
import { useHolidayCalendar } from '../hooks/use-holiday-calendar';
import type { CalendarEntry } from '../schemas/calendar.schema';

type MonthEvent = ComponentProps<typeof MonthCalendar>['events'][number];

interface HolidaysScreenProps {
  year: number;
  /** Today as 'YYYY-MM-DD', from the server. */
  today: string;
}

function colorFor(entry: CalendarEntry): string {
  if (entry.kind === CalendarEntryKind.Holiday) return CALENDAR_COLORS[CalendarEntryKind.Holiday];
  return CALENDAR_COLORS[entry.status ?? CalendarLeaveStatus.Approved];
}

export function HolidaysScreen({ year, today }: HolidaysScreenProps) {
  const t = useTranslations('holidays');
  const calendar = useHolidayCalendar(year);

  const entries = calendar.data ?? [];
  const events: MonthEvent[] = entries.map((entry) => ({
    id: entry.id,
    title:
      entry.status === CalendarLeaveStatus.Pending
        ? t('pendingTitle', { type: entry.title })
        : entry.title,
    date: localDateFromDateOnly(entry.start),
    end: localDateFromDateOnly(entry.end),
    allDay: true,
    color: colorFor(entry),
  }));
  const thisYearsHolidays = entries.filter(
    (e) => e.kind === CalendarEntryKind.Holiday && e.start.startsWith(String(year)),
  );

  return (
    <div className="flex flex-col gap-6 p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        <CalendarLegend />
      </header>

      {calendar.isError ? (
        <EmptyState
          icon={<CalendarIcon />}
          title={t('errorTitle')}
          description={t('errorDescription')}
        />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
          {calendar.isPending ? (
            <Skeleton className="h-[640px] rounded-2xl" />
          ) : (
            <MonthCalendar events={events} month={localDateFromDateOnly(today)} />
          )}
          <YearHolidayList year={year} today={today} holidays={thisYearsHolidays} />
        </div>
      )}
    </div>
  );
}
