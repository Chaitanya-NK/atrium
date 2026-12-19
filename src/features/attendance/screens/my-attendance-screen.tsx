'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Skeleton } from '@kineticui/ui';
import { MONTH_PATTERN, shiftMonth } from '@/shared/utils/date.utils';
import { AttendanceCalendar } from '../components/attendance-calendar';
import { FixRequestDialog } from '../components/fix-request-dialog';
import { MyFixes } from '../components/my-fixes';
import { TodayCard } from '../components/today-card';
import { useAttendanceMonth, useAttendanceToday } from '../hooks/use-attendance';
import type { MonthDay } from '../schemas/attendance.schema';
import { formatMinutes, monthStats } from '../utils/attendance.utils';

interface MyAttendanceScreenProps {
  /** 'YYYY-MM-DD' in the company's time zone, from the server. */
  today: string;
}

export function MyAttendanceScreen({ today }: MyAttendanceScreenProps) {
  const t = useTranslations('attendance');
  const asked = useSearchParams().get('month');
  const [month, setMonth] = useState(
    asked && MONTH_PATTERN.test(asked) ? asked : today.slice(0, 7),
  );
  const [fixing, setFixing] = useState<MonthDay | null>(null);
  const monthData = useAttendanceMonth(month);
  const todayData = useAttendanceToday();

  const go = (delta: number) => {
    const next = shiftMonth(month, delta);
    setMonth(next);
    window.history.replaceState(null, '', `?month=${next}`);
  };

  const stats = monthData.data ? monthStats(monthData.data.days) : null;

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-muted mt-1">{t('subtitle')}</p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <TodayCard />
        <div className="grid grid-cols-2 gap-3">
          <Stat label={t('stats.worked')} value={stats ? String(stats.worked) : '—'} />
          <Stat
            label={t('stats.average')}
            value={stats?.averageMinutes ? formatMinutes(stats.averageMinutes) : '—'}
          />
          <Stat
            label={t('stats.split')}
            value={stats ? `${stats.office} · ${stats.remote}` : '—'}
          />
          <Stat
            label={t('stats.toFix')}
            value={stats ? String(stats.toFix) : '—'}
            tone={stats && stats.toFix > 0 ? 'text-danger' : undefined}
          />
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        {monthData.data ? (
          <AttendanceCalendar
            month={month}
            days={monthData.data.days}
            onPrevious={() => go(-1)}
            onNext={() => go(1)}
            onFix={setFixing}
          />
        ) : (
          <Skeleton className="h-[520px] rounded-2xl" />
        )}
        <div className="flex flex-col gap-4">
          <p className="border-border text-muted rounded-2xl border border-dashed p-4 text-sm">
            {t('fixHint')}
          </p>
          <MyFixes />
        </div>
      </div>

      <FixRequestDialog
        key={fixing?.day ?? 'closed'}
        day={fixing}
        today={today}
        managerName={todayData.data?.managerName ?? null}
        onClose={() => setFixing(null)}
      />
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="border-border bg-surface flex flex-col gap-0.5 rounded-2xl border p-4">
      <span className="text-subtle text-xs">{label}</span>
      <span className={`font-display text-2xl font-semibold tabular-nums ${tone ?? ''}`}>
        {value}
      </span>
    </div>
  );
}
