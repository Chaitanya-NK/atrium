'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button, EmptyState, Skeleton, Tabs, TabsList, TabsTrigger } from '@kineticui/ui';
import { LayersIcon, PlusIcon, TreeIcon, UsersIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { TeamCard } from '../components/team-card';
import { TeamFormDialog } from '../components/team-form-dialog';
import { useTeams } from '../hooks/use-teams';

/** Tabs can't hold an empty value, so "every department" has a name of its own. */
const ALL = 'all';

export function TeamsScreen() {
  const t = useTranslations('teams');
  const list = useTeams();
  const [department, setDepartment] = useState(ALL);
  const [creating, setCreating] = useState(false);
  const data = list.data;

  const departments = data
    ? [...new Map(data.teams.map((team) => [team.departmentId, team.department])).entries()]
    : [];
  const shown = (data?.teams ?? []).filter(
    (team) => department === ALL || team.departmentId === department,
  );
  const inTeam = (data?.teams ?? []).reduce((sum, team) => sum + team.memberCount, 0);

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">
            {data && data.teams.length > 0
              ? t('summary', {
                  teams: data.teams.length,
                  inTeam,
                  total: inTeam + data.unassigned.length,
                })
              : t('summaryEmpty')}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href={ROUTES.orgChart}>
            <TreeIcon size={16} aria-hidden /> {t('orgChart')}
          </Link>
        </Button>
        {data?.canManage ? (
          <Button onClick={() => setCreating(true)}>
            <PlusIcon size={16} aria-hidden /> {t('newTeam')}
          </Button>
        ) : null}
      </header>

      {list.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-48 rounded-2xl" />
          ))}
        </div>
      ) : list.isError || !data ? (
        <EmptyState
          icon={<LayersIcon />}
          title={t('errorTitle')}
          description={t('errorDescription')}
        />
      ) : (
        <>
          {data.canManage && data.unassigned.length > 0 ? (
            <p className="border-warning/40 bg-warning-soft flex flex-wrap items-center gap-2 rounded-xl border px-4 py-3 text-sm">
              <UsersIcon size={15} aria-hidden className="text-warning" />
              <strong className="font-semibold">
                {t('unassigned', { count: data.unassigned.length })}
              </strong>
              <span className="text-muted">
                {data.unassigned.map((p) => p.name).join(', ')}. {t('unassignedHint')}
              </span>
            </p>
          ) : null}

          {data.teams.length === 0 ? (
            <EmptyState
              icon={<LayersIcon />}
              title={t('emptyTitle')}
              description={t('emptyDescription')}
            />
          ) : (
            <>
              {departments.length > 1 ? (
                <Tabs
                  defaultValue={ALL}
                  value={department}
                  onValueChange={setDepartment}
                  variant="pill"
                >
                  <TabsList aria-label={t('departmentsLabel')} className="flex-wrap">
                    <TabsTrigger value={ALL}>{t('allDepartments')}</TabsTrigger>
                    {departments.map(([id, name]) => (
                      <TabsTrigger key={id} value={id} className="whitespace-nowrap">
                        {name}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              ) : null}
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {shown.map((team) => (
                  <li key={team.id} className="flex">
                    <TeamCard team={team} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      {data?.canManage ? (
        <TeamFormDialog
          team={null}
          departments={data.departments}
          open={creating}
          onOpenChange={setCreating}
        />
      ) : null}
    </div>
  );
}
