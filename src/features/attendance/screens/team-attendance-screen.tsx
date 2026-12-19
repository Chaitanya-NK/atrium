'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { z } from 'zod';
import { useTranslations } from 'next-intl';
import { EmptyState, SkeletonTable, Tabs, TabsList, TabsTrigger } from '@kineticui/ui';
import { BarChartIcon } from '@kineticui/icons';
import { shiftMonth } from '@/shared/utils/date.utils';
import { FixApprovals } from '../components/fix-approvals';
import { TeamMonthGrid } from '../components/team-month-grid';
import { TeamToday } from '../components/team-today';
import { TeamView } from '../enums/attendance.enums';
import { useTeamMonth, useTeamToday } from '../hooks/use-attendance';

const ViewParamSchema = z.enum(TeamView).catch(TeamView.Today);

export function TeamAttendanceScreen({ today }: { today: string }) {
  const t = useTranslations('attendance.team');
  const params = useSearchParams();
  const [view, setView] = useState(ViewParamSchema.parse(params.get('view')));
  const [month, setMonth] = useState(today.slice(0, 7));
  const teamToday = useTeamToday();
  const teamMonth = useTeamMonth(month);

  const choose = (next: TeamView) => {
    setView(next);
    window.history.replaceState(null, '', `?view=${next}`);
  };

  const empty = teamToday.data && teamToday.data.members.length === 0;

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        <Tabs
          defaultValue={TeamView.Today}
          value={view}
          onValueChange={(v) => choose(v as TeamView)}
          variant="pill"
        >
          <TabsList aria-label={t('viewLabel')}>
            <TabsTrigger value={TeamView.Today}>{t('views.today')}</TabsTrigger>
            <TabsTrigger value={TeamView.Month}>{t('views.month')}</TabsTrigger>
          </TabsList>
        </Tabs>
      </header>

      {teamToday.isPending ? (
        <SkeletonTable rows={4} />
      ) : teamToday.isError ? (
        <EmptyState
          icon={<BarChartIcon />}
          title={t('errorTitle')}
          description={t('errorDescription')}
        />
      ) : empty ? (
        <EmptyState
          icon={<BarChartIcon />}
          title={t('emptyTitle')}
          description={t('emptyDescription')}
        />
      ) : view === TeamView.Today ? (
        <TeamToday members={teamToday.data.members} today={today} />
      ) : teamMonth.data ? (
        <TeamMonthGrid
          data={teamMonth.data}
          today={today}
          onPrevious={() => setMonth(shiftMonth(month, -1))}
          onNext={() => setMonth(shiftMonth(month, 1))}
        />
      ) : (
        <SkeletonTable rows={4} />
      )}

      <FixApprovals />
    </div>
  );
}
