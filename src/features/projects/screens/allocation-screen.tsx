'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { z } from 'zod';
import { useTranslations } from 'next-intl';
import {
  EmptyState,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@kineticui/ui';
import { GaugeIcon } from '@kineticui/icons';
import { PersonAvatar } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { FULL_WEEK } from '../constants/projects.constants';
import { AllocationView, ProjectStatus } from '../enums/projects.enums';
import { useAllocation } from '../hooks/use-projects';
import type { AllocationRow } from '../schemas/projects.schema';
import { allocationColumns, allocationStats, weekTone } from '../utils/projects.utils';

const ALL = 'all';

const TONE_COLOR = {
  over: 'var(--kn-warning)',
  room: 'var(--kn-info)',
  none: 'var(--kn-subtle)',
  ok: 'var(--kn-accent)',
} as const;

interface AllocationScreenProps {
  /** HR and the CEO: Everyone is there too, and where it opens. */
  canSeeCompany: boolean;
  /** Managers: Direct reports and Everyone under me. */
  hasReports: boolean;
}

export function AllocationScreen({ canSeeCompany, hasReports }: AllocationScreenProps) {
  const t = useTranslations('projects.allocation');
  const params = useSearchParams();
  const views = [
    ...(hasReports ? [AllocationView.Direct, AllocationView.Under] : []),
    ...(canSeeCompany ? [AllocationView.Company] : []),
  ];
  const fallback = canSeeCompany ? AllocationView.Company : AllocationView.Under;
  const [view, setView] = useState(() => {
    const asked = z.enum(AllocationView).safeParse(params.get('view'));
    return asked.success && views.includes(asked.data) ? asked.data : fallback;
  });
  const [department, setDepartment] = useState(ALL);
  const grid = useAllocation(view);

  const choose = (next: AllocationView) => {
    setView(next);
    setDepartment(ALL);
    window.history.replaceState(null, '', `?view=${next}`);
  };

  const people = useMemo(() => grid.data?.people ?? [], [grid.data]);
  const departments = useMemo(
    () => [...new Set(people.map((p) => p.department))].sort((a, b) => a.localeCompare(b)),
    [people],
  );
  const shown = department === ALL ? people : people.filter((p) => p.department === department);
  const columns = allocationColumns(shown);
  const stats = allocationStats(shown);
  const firstNames = (rows: AllocationRow[]) =>
    rows.length === 0 ? t('nobody') : rows.map((r) => r.name.split(' ')[0]).join(', ');

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        {view === AllocationView.Company && departments.length > 1 ? (
          <Select
            aria-label={t('department')}
            className="w-52"
            value={department}
            onValueChange={setDepartment}
            options={[
              { value: ALL, label: t('allDepartments') },
              ...departments.map((d) => ({ value: d, label: d })),
            ]}
          />
        ) : null}
        {views.length > 1 ? (
          <Tabs
            defaultValue={fallback}
            value={view}
            onValueChange={(v) => choose(v as AllocationView)}
            variant="pill"
          >
            <TabsList aria-label={t('viewLabel')}>
              {views.map((v) => (
                <TabsTrigger key={v} value={v} className="whitespace-nowrap">
                  {t(`views.${v}`)}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        ) : null}
      </header>

      {grid.isPending ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-96 rounded-2xl" />
        </>
      ) : grid.isError ? (
        <EmptyState
          icon={<GaugeIcon />}
          title={t('errorTitle')}
          description={t('errorDescription')}
        />
      ) : shown.length === 0 ? (
        <EmptyState
          icon={<GaugeIcon />}
          title={t('emptyTitle')}
          description={t('emptyDescription')}
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label={t('over')} value={stats.over.length} color="text-warning">
              {firstNames(stats.over)}
            </Stat>
            <Stat label={t('room')} value={stats.room.length} color="text-info">
              {firstNames(stats.room)}
            </Stat>
            <Stat label={t('none')} value={stats.none.length}>
              {firstNames(stats.none)}
            </Stat>
          </div>

          <Table style={{ minWidth: 360 + columns.length * 64 }}>
            <TableHead>
              <TableRow>
                <TableHeader className="px-5">{t('columns.person')}</TableHeader>
                {columns.map((c) => {
                  const paused = c.status === ProjectStatus.OnHold;
                  return (
                    <TableHeader
                      key={c.projectId}
                      className={`px-2 text-right ${paused ? 'opacity-50' : ''}`}
                      title={paused ? t('onHoldColumn', { name: c.name }) : c.name}
                    >
                      <Link href={ROUTES.project(c.projectId)} className="hover:text-foreground">
                        {c.code}
                      </Link>
                    </TableHeader>
                  );
                })}
                <TableHeader className="w-56 px-5">{t('columns.total')}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {shown.map((row) => {
                const tone = weekTone(row.totalAllocation);
                return (
                  <TableRow key={row.id}>
                    <TableCell className="px-5 py-2.5">
                      <Link
                        href={ROUTES.person(row.id)}
                        className="flex items-center gap-3 rounded-lg focus-visible:outline-2"
                      >
                        <PersonAvatar
                          id={row.id}
                          name={row.name}
                          photoVersion={row.photoVersion}
                          size="sm"
                        />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{row.name}</span>
                          <span className="text-subtle block truncate text-xs">{row.title}</span>
                        </span>
                      </Link>
                    </TableCell>
                    {columns.map((c) => {
                      const cell = row.projects.find((p) => p.projectId === c.projectId);
                      const paused = c.status === ProjectStatus.OnHold;
                      return (
                        <TableCell
                          key={c.projectId}
                          className={`px-2 py-2.5 text-right font-mono text-xs ${
                            cell ? (paused ? 'text-subtle' : '') : 'text-border-strong'
                          }`}
                        >
                          {cell ? (
                            `${cell.allocation}%`
                          ) : (
                            <span aria-label={t('notOn', { name: c.name })}>·</span>
                          )}
                        </TableCell>
                      );
                    })}
                    <TableCell className="px-5 py-2.5">
                      <span className="flex items-center gap-3">
                        <span className="bg-surface-raised h-2 flex-1 overflow-hidden rounded-full">
                          <span
                            className="block h-full rounded-full"
                            style={{
                              width: `${Math.min(row.totalAllocation, FULL_WEEK)}%`,
                              background: TONE_COLOR[tone],
                            }}
                          />
                        </span>
                        <span
                          className="w-11 text-right font-mono text-xs font-semibold"
                          style={{ color: tone === 'ok' ? undefined : TONE_COLOR[tone] }}
                        >
                          {row.totalAllocation}%
                        </span>
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <p className="text-subtle text-xs">{t('footnote')}</p>
        </>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  color,
  children,
}: {
  label: string;
  value: number;
  color?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-border bg-surface flex min-w-0 flex-col gap-0.5 rounded-2xl border p-4">
      <span className="text-subtle text-xs">{label}</span>
      <span className={`font-display text-2xl font-semibold ${color ?? ''}`}>{value}</span>
      <span className="text-subtle truncate text-xs">{children}</span>
    </div>
  );
}
