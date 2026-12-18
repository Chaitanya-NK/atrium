'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { z } from 'zod';
import { useTranslations } from 'next-intl';
import { EmptyState, SkeletonTable, Tabs, TabsList, TabsTrigger } from '@kineticui/ui';
import { UserCheckIcon } from '@kineticui/icons';
import { useMyProfile } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { firstName } from '@/shared/utils/string.utils';
import { MyTeamTable } from '../components/my-team-table';
import { AWAY_SOON_DAYS } from '../constants/org.constants';
import { TeamScope } from '../enums/org.enums';
import { useMyTeam } from '../hooks/use-my-team';
import { teamStats } from '../utils/my-team.utils';

/** ?scope=everyone opens with everyone under you. Anything else: direct reports. */
const ScopeParamSchema = z.enum(TeamScope).catch(TeamScope.Direct);

interface MyTeamScreenProps {
  /** Today as 'YYYY-MM-DD', in the company's time zone, from the server. */
  today: string;
}

export function MyTeamScreen({ today }: MyTeamScreenProps) {
  const t = useTranslations('org.myTeam');
  const scope = ScopeParamSchema.parse(useSearchParams().get('scope'));
  const setScope = (next: TeamScope) =>
    window.history.replaceState(null, '', `?${new URLSearchParams({ scope: next })}`);
  const team = useMyTeam(scope);
  const me = useMyProfile().data?.employeeId;
  const data = team.data;
  const stats = data ? teamStats(data.members, today, AWAY_SOON_DAYS) : null;
  const names = (list: readonly { name: string }[]) =>
    list.map((m) => firstName(m.name)).join(', ');

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        <Tabs
          defaultValue={TeamScope.Direct}
          value={scope}
          onValueChange={(value) => setScope(value as TeamScope)}
          variant="pill"
        >
          <TabsList aria-label={t('scopeLabel')}>
            <TabsTrigger value={TeamScope.Direct} className="whitespace-nowrap">
              {t('scope.direct')}
            </TabsTrigger>
            <TabsTrigger value={TeamScope.Everyone} className="whitespace-nowrap">
              {t('scope.everyone')}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </header>

      {team.isPending ? (
        <SkeletonTable rows={5} />
      ) : team.isError || !data || !stats ? (
        <EmptyState
          icon={<UserCheckIcon />}
          title={t('errorTitle')}
          description={t('errorDescription')}
        />
      ) : data.members.length === 0 ? (
        <EmptyState
          icon={<UserCheckIcon />}
          title={t('emptyTitle')}
          description={t('emptyDescription')}
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label={t('stats.outToday')} value={stats.out.length} tone="text-warning">
              {stats.out.length ? names(stats.out) : t('stats.everyoneIn')}
            </StatCard>
            <StatCard
              label={t('stats.approvals')}
              value={data.pendingApprovals}
              tone="text-accent"
              href={ROUTES.approvals}
            >
              {t('stats.openApprovals')}
            </StatCard>
            <StatCard
              label={t('stats.awaySoon', { days: AWAY_SOON_DAYS })}
              value={stats.awaySoon.length}
              href={ROUTES.teamCalendar}
            >
              {stats.awaySoon.length ? names(stats.awaySoon) : t('stats.nobodyAway')}
            </StatCard>
          </div>

          <MyTeamTable
            members={data.members}
            showManager={scope === TeamScope.Everyone}
            myEmployeeId={me}
          />
          <p className="text-subtle text-xs">{t('footnote', { count: data.members.length })}</p>
        </>
      )}
    </div>
  );
}

interface StatCardProps {
  label: string;
  value: number;
  tone?: string;
  href?: string;
  children: ReactNode;
}

function StatCard({ label, value, tone, href, children }: StatCardProps) {
  const body = (
    <>
      <span className="text-subtle text-xs">{label}</span>
      <span className={`font-display text-2xl font-semibold tabular-nums ${tone ?? ''}`}>
        {value}
      </span>
      <span className="text-muted truncate text-xs">{children}</span>
    </>
  );
  const box = 'border-border bg-surface flex min-w-0 flex-col gap-0.5 rounded-2xl border p-4';
  return href ? (
    <Link href={href} className={`${box} hover:bg-surface-raised`}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}
