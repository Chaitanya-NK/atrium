'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Button, EmptyState, Select, Skeleton } from '@kineticui/ui';
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from '@kineticui/icons';
import {
  DATE_ONLY_TIME_ZONE,
  monthRange,
  parseDateOnly,
  shiftMonth,
} from '@/shared/utils/date.utils';
import { TeamCalendarGrid } from '../components/team-calendar-grid';
import { TEAM_CALENDAR_COLORS } from '../constants/leave.constants';
import { useTeamCalendar } from '../hooks/use-team-calendar';
import { daysOfMonth, teamCalendarStats } from '../utils/team-calendar.utils';

/** Select can't hold an empty value, so "my team" has a name of its own. */
const MY_TEAM = 'team';

interface TeamCalendarScreenProps {
  /** Today as 'YYYY-MM-DD', in the company's time zone, from the server. */
  today: string;
}

export function TeamCalendarScreen({ today }: TeamCalendarScreenProps) {
  const t = useTranslations('teamCalendar');
  const format = useFormatter();
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [scope, setScope] = useState(MY_TEAM);
  const calendar = useTeamCalendar(month, scope === MY_TEAM ? '' : scope);

  const days = useMemo(() => daysOfMonth(month), [month]);
  const data = calendar.data;
  const holidays = useMemo(
    () => new Map((data?.holidays ?? []).map((h) => [h.date, h.name])),
    [data],
  );
  const stats = useMemo(
    () => (data ? teamCalendarStats(data.members, month, today, new Set(holidays.keys())) : null),
    [data, month, today, holidays],
  );

  const monthLabel = format.dateTime(parseDateOnly(monthRange(month).from), {
    month: 'long',
    year: 'numeric',
    timeZone: DATE_ONLY_TIME_ZONE,
  });
  const short = (date: string) =>
    format.dateTime(parseDateOnly(date), {
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const departmentName = data?.departments.find((d) => d.id === scope)?.name;

  // Leave types on screen this month, for the legend.
  const types = useMemo(() => {
    const seen = new Map<string, { name: string; color: string }>();
    for (const l of data?.members.flatMap((m) => m.leaves) ?? []) {
      seen.set(l.type, { name: l.typeName, color: l.color });
    }
    return [...seen.values()];
  }, [data]);

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">
            {departmentName
              ? t('subtitleDepartment', { department: departmentName })
              : t('subtitleTeam')}
          </p>
        </div>
        {data && data.departments.length > 0 ? (
          <Select
            aria-label={t('show')}
            options={[
              { value: MY_TEAM, label: t('myTeam') },
              ...data.departments.map((d) => ({ value: d.id, label: d.name })),
            ]}
            value={scope}
            onValueChange={setScope}
            className="w-48"
          />
        ) : null}
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            aria-label={t('previous')}
            onClick={() => setMonth((m) => shiftMonth(m, -1))}
          >
            <ChevronLeftIcon size={16} aria-hidden />
          </Button>
          <span className="min-w-36 text-center text-sm font-medium" aria-live="polite">
            {monthLabel}
          </span>
          <Button
            variant="ghost"
            size="sm"
            aria-label={t('next')}
            onClick={() => setMonth((m) => shiftMonth(m, 1))}
          >
            <ChevronRightIcon size={16} aria-hidden />
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={month === thisMonth}
            onClick={() => setMonth(thisMonth)}
          >
            {t('today')}
          </Button>
        </div>
      </header>

      {calendar.isPending ? (
        <Skeleton className="h-[420px] rounded-2xl" />
      ) : calendar.isError || !data || !stats ? (
        <EmptyState
          icon={<CalendarIcon />}
          title={t('errorTitle')}
          description={t('errorDescription')}
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label={t('stats.outToday')}>
              {stats.outToday === null ? (
                <span className="text-muted">{t('stats.notThisMonth')}</span>
              ) : (
                <>
                  {t('stats.outTodayValue', { count: stats.outToday })}
                  {stats.pendingToday ? (
                    <span className="text-muted ml-2 text-sm font-normal">
                      {t('stats.pendingToday', { count: stats.pendingToday })}
                    </span>
                  ) : null}
                </>
              )}
            </StatCard>
            <StatCard label={t('stats.peak')}>
              {stats.peak
                ? t('stats.peakValue', { date: short(stats.peak.date), count: stats.peak.count })
                : t('stats.peakNone')}
            </StatCard>
            <StatCard label={t('stats.pending')}>{stats.pendingRequests}</StatCard>
            <StatCard label={t('stats.holidays')}>
              {data.holidays.length
                ? format.list(
                    data.holidays.map((h) => short(h.date)),
                    { type: 'conjunction' },
                  )
                : t('stats.holidaysNone')}
            </StatCard>
          </div>

          {data.members.length === 0 ? (
            <p className="border-border text-muted rounded-2xl border border-dashed px-5 py-10 text-center text-sm">
              {t('empty')}
            </p>
          ) : (
            <TeamCalendarGrid
              members={data.members}
              days={days}
              holidays={holidays}
              today={today}
            />
          )}

          <ul className="text-muted flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            {types.map((type) => (
              <li key={type.name} className="flex items-center gap-2">
                <span className="size-3 rounded-[3px]" style={{ background: type.color }} />
                {type.name}
              </li>
            ))}
            <li className="flex items-center gap-2">
              <span className="border-muted size-3 rounded-[3px] border border-dashed" />
              {t('legend.pending')}
            </li>
            <li className="flex items-center gap-2">
              <span
                className="size-3 rounded-[3px]"
                style={{ background: TEAM_CALENDAR_COLORS.holiday, opacity: 0.55 }}
              />
              {t('legend.holiday')}
            </li>
            <li className="flex items-center gap-2">
              <span className="ring-accent size-3 rounded-[3px] ring-1 ring-inset" />
              {t('legend.today')}
            </li>
          </ul>
        </>
      )}
    </div>
  );
}

function StatCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-border bg-surface flex flex-col gap-1 rounded-2xl border p-4">
      <span className="text-subtle text-xs">{label}</span>
      <span className="text-lg font-semibold">{children}</span>
    </div>
  );
}
