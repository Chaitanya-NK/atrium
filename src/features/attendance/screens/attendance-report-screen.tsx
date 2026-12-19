'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Button, EmptyState, Select, SkeletonTable } from '@kineticui/ui';
import { ChevronLeftIcon, ChevronRightIcon, DownloadIcon, TableIcon } from '@kineticui/icons';
import { DATE_ONLY_TIME_ZONE, parseDateOnly, shiftMonth } from '@/shared/utils/date.utils';
import { useAttendanceReport } from '../hooks/use-attendance';
import { formatMinutes } from '../utils/attendance.utils';
import { averageMinutes, reportCsv, reportTotals } from '../utils/report.utils';

/** Select can't hold an empty value, so "every department" has a name of its own. */
const ALL = 'all';

export function AttendanceReportScreen({ today }: { today: string }) {
  const t = useTranslations('attendance.report');
  const format = useFormatter();
  // Last month by default: the one HR usually needs, and it's complete.
  const [month, setMonth] = useState(shiftMonth(today.slice(0, 7), -1));
  const [department, setDepartment] = useState(ALL);
  const report = useAttendanceReport(month, department === ALL ? '' : department);
  const data = report.data;
  const totals = data ? reportTotals(data.rows) : null;
  const title = format.dateTime(parseDateOnly(`${month}-01`), {
    month: 'long',
    year: 'numeric',
    timeZone: DATE_ONLY_TIME_ZONE,
  });

  function download() {
    if (!data) return;
    const csv = reportCsv(data.rows, {
      code: t('columns.code'),
      name: t('columns.name'),
      department: t('columns.department'),
      workingDays: t('columns.workingDays'),
      worked: t('columns.worked'),
      office: t('columns.office'),
      remote: t('columns.remote'),
      leave: t('columns.leave'),
      absent: t('columns.absent'),
      missing: t('columns.missing'),
      average: t('columns.average'),
    });
    // A byte-order mark so Excel reads the names as UTF-8.
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dept = data.departments.find((d) => d.id === department)?.name;
    link.href = url;
    link.download = `attendance-${month}${dept ? `-${dept.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : ''}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-3">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setMonth(shiftMonth(month, -1))}
            aria-label={t('previous')}
          >
            <ChevronLeftIcon size={15} aria-hidden />
          </Button>
          <span className="min-w-36 text-center text-sm font-semibold">{title}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setMonth(shiftMonth(month, 1))}
            disabled={month >= today.slice(0, 7)}
            aria-label={t('next')}
          >
            <ChevronRightIcon size={15} aria-hidden />
          </Button>
        </div>
        <Select
          aria-label={t('department')}
          className="w-52"
          value={department}
          onValueChange={setDepartment}
          options={[
            { value: ALL, label: t('allDepartments') },
            ...(data?.departments ?? []).map((d) => ({ value: d.id, label: d.name })),
          ]}
        />
        <Button onClick={download} disabled={!data || data.rows.length === 0}>
          <DownloadIcon size={16} aria-hidden /> {t('download')}
        </Button>
      </header>

      {report.isPending ? (
        <SkeletonTable rows={8} />
      ) : report.isError || !data || !totals ? (
        <EmptyState
          icon={<TableIcon />}
          title={t('errorTitle')}
          description={t('errorDescription')}
        />
      ) : data.rows.length === 0 ? (
        <EmptyState
          icon={<TableIcon />}
          title={t('emptyTitle')}
          description={t('emptyDescription')}
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={t('stats.people')} value={String(totals.people)} />
            <Stat
              label={t('stats.attendance')}
              value={totals.attendancePercent === null ? '—' : `${totals.attendancePercent}%`}
              hint={t('stats.attendanceHint')}
            />
            <Stat
              label={t('stats.remote')}
              value={totals.remotePercent === null ? '—' : `${totals.remotePercent}%`}
              hint={t('stats.remoteHint')}
            />
            <Stat
              label={t('stats.missing')}
              value={String(totals.missing)}
              hint={t('stats.missingHint')}
              tone={totals.missing ? 'text-danger' : undefined}
            />
          </div>

          <div className="border-border bg-surface overflow-x-auto rounded-2xl border">
            <table className="w-full min-w-[960px] border-collapse text-sm">
              <thead>
                <tr className="text-subtle text-xs">
                  <th className="px-5 py-3 text-left font-medium">{t('columns.person')}</th>
                  {(
                    [
                      'workingDays',
                      'worked',
                      'office',
                      'remote',
                      'leave',
                      'absent',
                      'missing',
                      'average',
                    ] as const
                  ).map((c) => (
                    <th key={c} className="px-3 py-3 text-right font-medium last:pr-5">
                      {t(`columns.${c}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => {
                  const avg = averageMinutes(r);
                  return (
                    <tr key={r.id} className="border-border border-t">
                      <td className="px-5 py-2.5">
                        <span className="block font-medium">{r.name}</span>
                        <span className="text-subtle text-xs">
                          {r.department} · <span className="font-mono">{r.empCode}</span>
                        </span>
                      </td>
                      <Num value={r.workingDays} muted />
                      <Num value={r.worked} />
                      <Num value={r.office} muted />
                      <Num value={r.remote} muted />
                      <Num value={r.leave} muted />
                      <Num value={r.absent} tone={r.absent ? 'text-warning' : 'text-subtle'} />
                      <Num value={r.missing} tone={r.missing ? 'text-danger' : 'text-subtle'} />
                      <td className="px-3 py-2.5 pr-5 text-right font-mono text-xs tabular-nums">
                        {avg === null ? '—' : formatMinutes(avg)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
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
  value: string;
  hint?: string;
  tone?: string;
}) {
  return (
    <div className="border-border bg-surface flex flex-col gap-0.5 rounded-2xl border p-4">
      <span className="text-subtle text-xs">{label}</span>
      <span className={`font-display text-2xl font-semibold tabular-nums ${tone ?? ''}`}>
        {value}
      </span>
      {hint ? <span className="text-subtle text-xs">{hint}</span> : null}
    </div>
  );
}

function Num({ value, muted, tone }: { value: number; muted?: boolean; tone?: string }) {
  return (
    <td
      className={`px-3 py-2.5 text-right font-mono text-xs tabular-nums ${tone ?? (muted ? 'text-muted' : '')}`}
    >
      {value}
    </td>
  );
}
