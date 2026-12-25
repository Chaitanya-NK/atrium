'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Button,
  downloadFile,
  EmptyState,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableFoot,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@kineticui/ui';
import { ChevronLeftIcon, ChevronRightIcon, DownloadIcon, TimerIcon } from '@kineticui/icons';
import { cn } from '@kineticui/core';
import { PersonAvatar } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { HoursRange } from '../enums/timesheets.enums';
import { useWeekLabel } from '../hooks/use-week-label';
import { useProjectHours } from '../hooks/use-timesheets';
import {
  hoursRange,
  projectHoursCsv,
  projectHoursTotals,
  shiftAnchor,
} from '../utils/report.utils';

/** Over this share of the plan, a row turns amber; under the lower one, blue. */
const OVER_PLAN = 1.1;
const UNDER_PLAN = 0.8;

interface ProjectHoursPanelProps {
  projectId: string;
  code: string;
  startDate: string;
  client: string | null;
  billable: boolean;
  today: string;
}

/** A project's Hours tab: planned vs logged per person, for a week, a month or since the start. */
export function ProjectHoursPanel({
  projectId,
  code,
  startDate,
  client,
  billable,
  today,
}: ProjectHoursPanelProps) {
  const t = useTranslations('timesheets.projectHours');
  const format = useFormatter();
  const weekLabel = useWeekLabel();
  const [range, setRange] = useState(HoursRange.Month);
  const [anchor, setAnchor] = useState(today);
  const { from, to } = hoursRange(range, anchor, startDate, today);
  const hours = useProjectHours(projectId, from, to);

  const day = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const label =
    range === HoursRange.Week
      ? weekLabel(from)
      : range === HoursRange.Month
        ? format.dateTime(parseDateOnly(from), {
            month: 'long',
            year: 'numeric',
            timeZone: DATE_ONLY_TIME_ZONE,
          })
        : t('sinceStart', { date: day(from) });
  const atLatest = to >= today;

  const people = hours.data?.people ?? [];
  const totals = projectHoursTotals(people);

  function download() {
    downloadFile(
      new Blob(
        [
          '\uFEFF',
          projectHoursCsv(people, {
            name: t('csv.name'),
            role: t('csv.role'),
            share: t('csv.share'),
            planned: t('csv.planned'),
            logged: t('csv.logged'),
            waiting: t('csv.waiting'),
          }),
        ],
        { type: 'text/csv;charset=utf-8' },
      ),
      `${code.toLowerCase()}-hours-${from}-to-${to}.csv`,
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        {range !== HoursRange.All ? (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              aria-label={t('previous')}
              onClick={() => setAnchor(shiftAnchor(range, anchor, -1))}
            >
              <ChevronLeftIcon size={15} aria-hidden />
            </Button>
            <span className="min-w-[140px] text-center text-sm font-semibold">{label}</span>
            <Button
              variant="outline"
              size="sm"
              aria-label={t('next')}
              disabled={atLatest}
              onClick={() => setAnchor(shiftAnchor(range, anchor, 1))}
            >
              <ChevronRightIcon size={15} aria-hidden />
            </Button>
          </div>
        ) : (
          <span className="text-sm font-semibold">{label}</span>
        )}
        <span className="flex-1" />
        <Tabs
          defaultValue={HoursRange.Month}
          value={range}
          onValueChange={(v) => {
            setRange(v as HoursRange);
            setAnchor(today);
          }}
          variant="pill"
        >
          <TabsList aria-label={t('rangeLabel')}>
            {Object.values(HoursRange).map((r) => (
              <TabsTrigger key={r} value={r} className="whitespace-nowrap">
                {t(`ranges.${r}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <Button variant="outline" size="sm" disabled={people.length === 0} onClick={download}>
          <DownloadIcon size={15} aria-hidden /> {t('download')}
        </Button>
      </div>

      {hours.isPending ? (
        <Skeleton className="h-72 rounded-2xl" />
      ) : hours.isError ? (
        <EmptyState icon={<TimerIcon />} title={t('errorTitle')} description={t('errorBody')} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={t('logged')} value={`${totals.logged}h`} hint={t('loggedHint')} />
            <Stat label={t('planned')} value={`${totals.planned}h`} hint={t('plannedHint')} />
            <Stat
              label={billable && client ? t('billable', { client }) : t('billableNone')}
              value={billable ? `${totals.logged}h` : '—'}
              hint={billable ? t('billableHint') : t('internalHint')}
              tone={billable ? 'text-accent' : undefined}
            />
            <Stat
              label={t('waiting')}
              value={`${totals.waiting}h`}
              hint={t('waitingHint')}
              tone={totals.waiting > 0 ? 'text-info' : undefined}
            />
          </div>

          {people.length === 0 ? (
            <p className="text-muted text-sm">{t('empty')}</p>
          ) : (
            <Table style={{ minWidth: 760 }}>
              <TableHead>
                <TableRow>
                  <TableHeader className="px-5">{t('columns.person')}</TableHeader>
                  <TableHeader>{t('columns.role')}</TableHeader>
                  <TableHeader className="text-right">{t('columns.share')}</TableHeader>
                  <TableHeader className="text-right">{t('columns.planned')}</TableHeader>
                  <TableHeader className="text-right">{t('columns.logged')}</TableHeader>
                  <TableHeader className="w-60 px-5">{t('columns.versus')}</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {people.map((p) => {
                  const ratio = p.planned > 0 ? p.logged / p.planned : p.logged > 0 ? 2 : 0;
                  const tone =
                    ratio > OVER_PLAN
                      ? 'var(--kn-warning)'
                      : ratio < UNDER_PLAN
                        ? 'var(--kn-info)'
                        : 'var(--kn-accent)';
                  return (
                    <TableRow key={p.id}>
                      <TableCell className="px-5 py-2.5">
                        <Link
                          href={ROUTES.person(p.id)}
                          className="flex items-center gap-3 rounded-lg focus-visible:outline-2"
                        >
                          <PersonAvatar
                            id={p.id}
                            name={p.name}
                            photoVersion={p.photoVersion}
                            size="sm"
                          />
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{p.name}</span>
                            <span className="text-subtle block truncate text-xs">
                              {p.allocation === null ? t('left') : p.title}
                            </span>
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="text-muted">{p.role ?? '—'}</TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        {p.allocation === null ? '—' : `${p.allocation}%`}
                      </TableCell>
                      <TableCell className="text-muted text-right font-mono text-xs">
                        {p.planned}h
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        {p.logged}h
                        {p.waiting > 0 ? (
                          <span className="text-info block text-[10px]">
                            {t('waiting')}: {p.waiting}h
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="px-5">
                        <span className="flex items-center gap-3">
                          <span className="bg-surface-raised h-2 flex-1 overflow-hidden rounded-full">
                            <span
                              className="block h-full rounded-full"
                              style={{ width: `${Math.min(ratio, 1) * 100}%`, background: tone }}
                            />
                          </span>
                          <span
                            className="w-11 text-right font-mono text-xs"
                            style={{ color: tone }}
                          >
                            {p.planned > 0 ? `${Math.round(ratio * 100)}%` : '—'}
                          </span>
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
              <TableFoot>
                <TableRow>
                  <TableCell colSpan={3} className="px-5 font-semibold">
                    {t('team')}
                  </TableCell>
                  <TableCell className="text-muted text-right font-mono text-xs">
                    {totals.planned}h
                  </TableCell>
                  <TableCell className="text-accent text-right font-mono text-xs">
                    {totals.logged}h
                  </TableCell>
                  <TableCell />
                </TableRow>
              </TableFoot>
            </Table>
          )}
          <p className="text-subtle text-xs">{t('footnote')}</p>
        </>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: ReactNode;
  hint: string;
  tone?: string;
}) {
  return (
    <div className="border-border bg-surface flex min-w-0 flex-col gap-0.5 rounded-2xl border p-4">
      <span className="text-subtle truncate text-xs">{label}</span>
      <span className={cn('font-display text-2xl font-semibold', tone)}>{value}</span>
      <span className="text-subtle truncate text-xs">{hint}</span>
    </div>
  );
}
