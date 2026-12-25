'use client';

import { useMemo, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import {
  BarChart,
  BarList,
  Button,
  EmptyState,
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
  downloadFile,
} from '@kineticui/ui';
import { DownloadIcon, FileTextIcon } from '@kineticui/icons';
import { toCsv } from '@/shared/utils/csv.utils';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { TEAM_ICON } from '../components/ticket-badges';
import { REPORT_PERIODS } from '../constants/helpdesk.constants';
import { useHelpdeskReport } from '../hooks/use-helpdesk';
import { durationLabel } from '../utils/helpdesk.utils';
import { reportTotals } from '../utils/report.utils';

/** How fast each team answers, how often it's on time, and what people think. Numbers only. */
export function HelpdeskReportScreen() {
  const t = useTranslations('helpdesk.report');
  const tt = useTranslations('helpdesk.team');
  const tc = useTranslations('helpdesk.category');
  const format = useFormatter();
  const [days, setDays] = useState<number>(30);
  const report = useHelpdeskReport(days);
  const data = report.data;
  const totals = useMemo(() => (data ? reportTotals(data.teams) : null), [data]);

  const weeks = useMemo(() => {
    if (!data) return [];
    const byWeek = new Map<string, Record<string, number | string>>();
    for (const w of data.weeks) {
      const label = format.dateTime(parseDateOnly(w.weekStart), {
        day: 'numeric',
        month: 'short',
        timeZone: DATE_ONLY_TIME_ZONE,
      });
      const row = byWeek.get(w.weekStart) ?? { week: label };
      row[w.team] = w.opened;
      byWeek.set(w.weekStart, row);
    }
    return [...byWeek.values()];
  }, [data, format]);

  function download() {
    if (!data) return;
    const csv = toCsv([
      [
        t('columns.team'),
        t('columns.opened'),
        t('columns.resolved'),
        t('columns.openNow'),
        t('csv.replyMinutes'),
        t('csv.fixMinutes'),
        t('csv.onTime'),
        t('columns.rating'),
        t('csv.ratings'),
      ],
      ...data.teams.map((r) => [
        tt(r.team),
        r.opened,
        r.resolved,
        r.openNow,
        r.replyMinutes,
        r.fixMinutes,
        r.onTimePct,
        r.rating,
        r.ratings,
      ]),
    ]);
    downloadFile(
      new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }),
      `helpdesk-last-${days}-days.csv`,
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-3">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        <Tabs
          defaultValue="30"
          value={String(days)}
          onValueChange={(v) => setDays(Number(v))}
          variant="pill"
        >
          <TabsList aria-label={t('periodLabel')}>
            {REPORT_PERIODS.map((p) => (
              <TabsTrigger key={p} value={String(p)}>
                {t(`periods.${p}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <Button variant="outline" onClick={download} disabled={!data}>
          <DownloadIcon size={16} aria-hidden /> {t('download')}
        </Button>
      </header>

      {report.isPending ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-2xl" />
        </>
      ) : report.isError || !data || !totals ? (
        <EmptyState icon={<FileTextIcon />} title={t('errorTitle')} description={t('errorBody')} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label={t('stats.opened')}
              value={String(totals.opened)}
              hint={t('stats.openedHint', { count: totals.openNow })}
            />
            <Stat
              label={t('stats.resolved')}
              value={String(totals.resolved)}
              hint={t('stats.resolvedHint')}
              tone="text-success"
            />
            <Stat
              label={t('stats.onTime')}
              value={totals.onTimePct !== null ? `${totals.onTimePct}%` : '—'}
              hint={t('stats.onTimeHint')}
              tone="text-accent"
            />
            <Stat
              label={t('stats.rating')}
              value={totals.rating !== null ? `${totals.rating.toFixed(1)} ★` : '—'}
              hint={t('stats.ratingHint', { count: totals.ratings })}
              tone="text-warning"
            />
          </div>

          <div className="border-border bg-surface overflow-x-auto rounded-2xl border">
            <Table className="min-w-[860px]">
              <TableHead>
                <TableRow className="text-subtle text-left text-xs">
                  <TableHeader className="px-5 py-3 font-medium">{t('columns.team')}</TableHeader>
                  <TableHeader className="px-3 py-3 text-right font-medium">
                    {t('columns.opened')}
                  </TableHeader>
                  <TableHeader className="px-3 py-3 text-right font-medium">
                    {t('columns.resolved')}
                  </TableHeader>
                  <TableHeader className="px-3 py-3 text-right font-medium">
                    {t('columns.openNow')}
                  </TableHeader>
                  <TableHeader className="px-3 py-3 text-right font-medium">
                    {t('columns.reply')}
                  </TableHeader>
                  <TableHeader className="px-3 py-3 text-right font-medium">
                    {t('columns.fix')}
                  </TableHeader>
                  <TableHeader className="w-56 px-3 py-3 font-medium">
                    {t('columns.onTime')}
                  </TableHeader>
                  <TableHeader className="px-5 py-3 text-right font-medium">
                    {t('columns.rating')}
                  </TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.teams.map((r) => {
                  const Icon = TEAM_ICON[r.team];
                  const low = r.onTimePct !== null && r.onTimePct < 85;
                  return (
                    <TableRow key={r.team}>
                      <TableCell className="px-5 py-3">
                        <span className="flex items-center gap-3">
                          <Icon size={16} aria-hidden className="text-muted" />
                          <span className="flex flex-col">
                            <span className="font-medium">{tt(r.team)}</span>
                            <span className="text-subtle text-xs">
                              {r.people.join(', ') || t('nobody')}
                            </span>
                          </span>
                        </span>
                      </TableCell>
                      <TableCell className="px-3 py-3 text-right font-mono text-xs">
                        {r.opened}
                      </TableCell>
                      <TableCell className="px-3 py-3 text-right font-mono text-xs">
                        {r.resolved}
                      </TableCell>
                      <TableCell className="px-3 py-3 text-right font-mono text-xs">
                        {r.openNow}
                      </TableCell>
                      <TableCell className="px-3 py-3 text-right font-mono text-xs">
                        {durationLabel(r.replyMinutes)}
                      </TableCell>
                      <TableCell className="px-3 py-3 text-right font-mono text-xs">
                        {durationLabel(r.fixMinutes)}
                      </TableCell>
                      <TableCell className="px-3 py-3">
                        {r.onTimePct === null ? (
                          <span className="text-subtle">—</span>
                        ) : (
                          <span className="flex items-center gap-2">
                            <span className="bg-surface-raised h-1.5 flex-1 overflow-hidden rounded-full">
                              <span
                                className={`block h-full ${low ? 'bg-warning' : 'bg-success'}`}
                                style={{ width: `${r.onTimePct}%` }}
                              />
                            </span>
                            <span
                              className={`font-mono text-xs ${low ? 'text-warning' : 'text-success'}`}
                            >
                              {r.onTimePct}%
                            </span>
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-warning px-5 py-3 text-right">
                        {r.rating !== null ? (
                          `${r.rating.toFixed(1)} ★`
                        ) : (
                          <span className="text-subtle">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
              <h2 className="font-semibold">{t('weekly')}</h2>
              <BarChart
                data={weeks}
                index="week"
                stacked
                height={220}
                series={data.teams.map((r) => ({ key: r.team, name: tt(r.team) }))}
              />
            </section>
            <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
              <h2 className="font-semibold">{t('topCategories')}</h2>
              {data.categories.length === 0 ? (
                <p className="text-muted text-sm">{t('noCategories')}</p>
              ) : (
                <BarList
                  items={data.categories.map((c) => ({
                    name: `${tc(`${c.team}.${c.category}` as Parameters<typeof tc>[0])} · ${tt(c.team)}`,
                    value: c.opened,
                  }))}
                />
              )}
            </section>
          </div>
          <p className="text-subtle text-xs">{data.allTeams ? t('footerAll') : t('footerOwn')}</p>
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
  value: string;
  hint: string;
  tone?: string;
}) {
  return (
    <div className="border-border bg-surface flex flex-col gap-1 rounded-2xl border p-4">
      <span className="text-subtle text-xs">{label}</span>
      <span className={`font-display text-2xl font-semibold ${tone ?? ''}`}>{value}</span>
      <span className="text-subtle text-xs">{hint}</span>
    </div>
  );
}
