'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  downloadFile,
  EmptyState,
  Field,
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
  Textarea,
  toast,
} from '@kineticui/ui';
import { ChevronLeftIcon, ChevronRightIcon, DownloadIcon, FileTextIcon } from '@kineticui/icons';
import { cn } from '@kineticui/core';
import { DATE_ONLY_TIME_ZONE, parseDateOnly, shiftMonth } from '@/shared/utils/date.utils';
import { RETURN_NOTE_MAX } from '../constants/timesheets.constants';
import { ReportView, RowKind, TimesheetStatus } from '../enums/timesheets.enums';
import { useWeekLabel } from '../hooks/use-week-label';
import { useReopenTimesheet, useTimesheetReport } from '../hooks/use-timesheets';
import type { ReportPerson, ReportWeek } from '../schemas/timesheets.schema';
import {
  isDue,
  reportByPerson,
  reportByProject,
  reportCsv,
  reportTotals,
} from '../utils/report.utils';
import { weekStartOf } from '../utils/timesheets.utils';

const ALL = 'all';

type WeekTone = 'approved' | 'submitted' | 'returned' | 'late' | 'upcoming';

const WEEK_COLOR: Record<WeekTone, string> = {
  approved: 'bg-success',
  submitted: 'bg-info',
  returned: 'bg-warning',
  late: 'bg-border-strong',
  upcoming: 'border border-dashed border-border-strong bg-transparent',
};

function weekTone(week: ReportWeek, currentWeek: string): WeekTone {
  if (week.status === TimesheetStatus.Approved) return 'approved';
  if (week.status === TimesheetStatus.Submitted) return 'submitted';
  if (week.status === TimesheetStatus.Returned) return 'returned';
  return isDue(week.weekStart, currentWeek) ? 'late' : 'upcoming';
}

interface TimesheetReportScreenProps {
  today: string;
  /** HR: weeks can be reopened from here. */
  canReopen: boolean;
}

export function TimesheetReportScreen({ today, canReopen }: TimesheetReportScreenProps) {
  const t = useTranslations('timesheets.report');
  const ts = useTranslations('timesheets.status');
  const format = useFormatter();
  const weekLabel = useWeekLabel();
  const thisMonth = today.slice(0, 7);
  const currentWeek = weekStartOf(today);
  const [month, setMonth] = useState(thisMonth);
  const [department, setDepartment] = useState(ALL);
  const [view, setView] = useState(ReportView.Projects);
  const [reopening, setReopening] = useState<{ person: ReportPerson; week: ReportWeek } | null>(
    null,
  );
  const report = useTimesheetReport(month);

  const dept = department === ALL ? null : department;
  const lines = useMemo(() => report.data?.lines ?? [], [report.data]);
  const people = useMemo(() => report.data?.people ?? [], [report.data]);
  const departments = useMemo(
    () => [...new Set(people.map((p) => p.department))].sort((a, b) => a.localeCompare(b)),
    [people],
  );
  const byProject = reportByProject(lines, dept);
  const byPerson = reportByPerson(people, lines, dept);
  const totals = reportTotals(people, lines, dept, currentWeek);
  const maxShare = Math.max(1, ...byProject.map((r) => r.hours));

  const title = format.dateTime(parseDateOnly(`${month}-01`), {
    month: 'long',
    year: 'numeric',
    timeZone: DATE_ONLY_TIME_ZONE,
  });

  function download() {
    const csv = reportCsv(
      lines,
      dept,
      {
        code: t('csv.code'),
        name: t('csv.name'),
        department: t('csv.department'),
        week: t('csv.week'),
        status: t('csv.status'),
        project: t('csv.project'),
        projectName: t('csv.projectName'),
        client: t('csv.client'),
        billable: t('csv.billable'),
        hours: t('csv.hours'),
        yes: t('csv.yes'),
        no: t('csv.no'),
      },
      (status) => ts(status),
    );
    const suffix = dept ? `-${dept.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : '';
    // A byte-order mark so Excel reads the names as UTF-8.
    downloadFile(
      new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }),
      `timesheets-${month}${suffix}.csv`,
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-3">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            aria-label={t('previousMonth')}
            onClick={() => setMonth(shiftMonth(month, -1))}
          >
            <ChevronLeftIcon size={15} aria-hidden />
          </Button>
          <span className="min-w-[130px] text-center text-sm font-semibold">{title}</span>
          <Button
            variant="outline"
            size="sm"
            aria-label={t('nextMonth')}
            disabled={month >= thisMonth}
            onClick={() => setMonth(shiftMonth(month, 1))}
          >
            <ChevronRightIcon size={15} aria-hidden />
          </Button>
        </div>
        {departments.length > 1 ? (
          <Select
            aria-label={t('department')}
            size="sm"
            className="w-48"
            value={department}
            onValueChange={setDepartment}
            options={[
              { value: ALL, label: t('allDepartments') },
              ...departments.map((d) => ({ value: d, label: d })),
            ]}
          />
        ) : null}
        <Button onClick={download} disabled={lines.length === 0}>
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
          <Skeleton className="h-96 rounded-2xl" />
        </>
      ) : report.isError ? (
        <EmptyState icon={<FileTextIcon />} title={t('errorTitle')} description={t('errorBody')} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label={t('logged')}
              value={`${totals.logged.toLocaleString('en-IN')}h`}
              hint={t('loggedHint', { hours: totals.expected.toLocaleString('en-IN') })}
            />
            <Stat
              label={t('billable')}
              value={`${totals.billable.toLocaleString('en-IN')}h`}
              hint={t('billableHint', { share: totals.billableShare })}
              tone="text-accent"
            />
            <Stat
              label={t('waiting')}
              value={t('waitingValue', { count: totals.waiting })}
              hint={t('waitingHint')}
              tone={totals.waiting > 0 ? 'text-info' : undefined}
            />
            <Stat
              label={t('late')}
              value={t('lateValue', { count: totals.lateWeeks })}
              hint={totals.latePeople.length > 0 ? totals.latePeople.join(', ') : t('nobody')}
              tone={totals.lateWeeks > 0 ? 'text-warning' : undefined}
            />
          </div>

          <Tabs
            defaultValue={ReportView.Projects}
            value={view}
            onValueChange={(v) => setView(v as ReportView)}
            variant="pill"
          >
            <TabsList aria-label={t('viewLabel')}>
              {Object.values(ReportView).map((v) => (
                <TabsTrigger key={v} value={v}>
                  {t(`views.${v}`)}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          {view === ReportView.Projects ? (
            byProject.length === 0 ? (
              <p className="text-muted text-sm">{t('empty')}</p>
            ) : (
              <Table style={{ minWidth: 760 }}>
                <TableHead>
                  <TableRow>
                    <TableHeader className="px-5">{t('projects.project')}</TableHeader>
                    <TableHeader>{t('projects.client')}</TableHeader>
                    <TableHeader className="text-right">{t('projects.people')}</TableHeader>
                    <TableHeader className="text-right">{t('projects.hours')}</TableHeader>
                    <TableHeader className="text-right">{t('projects.billable')}</TableHeader>
                    <TableHeader className="w-56 px-5">{t('projects.share')}</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {byProject.map((r) => {
                    const share =
                      totals.logged > 0 ? Math.round((r.hours / totals.logged) * 100) : 0;
                    return (
                      <TableRow key={r.rowId}>
                        <TableCell className="px-5 py-2.5">
                          <span className="flex items-center gap-2.5">
                            <span
                              className={cn(
                                'bg-surface-raised rounded-md px-1.5 py-1 font-mono text-[11px] font-semibold',
                                r.kind === RowKind.Project ? 'text-accent' : 'text-muted',
                              )}
                            >
                              {r.code}
                            </span>
                            <span className="font-medium">{r.name}</span>
                          </span>
                        </TableCell>
                        <TableCell className="text-muted">
                          {r.kind === RowKind.Bucket ? t('projects.internal') : (r.client ?? '—')}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs">{r.people}</TableCell>
                        <TableCell className="text-right font-mono text-xs">
                          {r.hours.toLocaleString('en-IN')}h
                        </TableCell>
                        <TableCell
                          className={cn(
                            'text-right font-mono text-xs',
                            r.billable ? 'text-accent' : 'text-subtle',
                          )}
                        >
                          {r.billable ? `${r.hours.toLocaleString('en-IN')}h` : '—'}
                        </TableCell>
                        <TableCell className="px-5">
                          <span className="flex items-center gap-3">
                            <span className="bg-surface-raised h-2 flex-1 overflow-hidden rounded-full">
                              <span
                                className={cn(
                                  'block h-full rounded-full',
                                  r.billable
                                    ? 'bg-accent'
                                    : r.kind === RowKind.Project
                                      ? 'bg-info'
                                      : 'bg-border-strong',
                                )}
                                style={{ width: `${(r.hours / maxShare) * 100}%` }}
                              />
                            </span>
                            <span className="text-muted w-10 text-right font-mono text-xs">
                              {share}%
                            </span>
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )
          ) : (
            <>
              <Table style={{ minWidth: 760 }}>
                <TableHead>
                  <TableRow>
                    <TableHeader className="px-5">{t('people.person')}</TableHeader>
                    <TableHeader className="text-right">{t('people.expected')}</TableHeader>
                    <TableHeader className="text-right">{t('people.logged')}</TableHeader>
                    <TableHeader className="text-right">{t('people.billable')}</TableHeader>
                    <TableHeader className="text-right">{t('people.internal')}</TableHeader>
                    <TableHeader className="px-5">{t('people.weeks')}</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {byPerson.map(({ person, logged, billable, internal }) => (
                    <TableRow key={person.id}>
                      <TableCell className="px-5 py-2.5">
                        <span className="block font-medium">{person.name}</span>
                        <span className="text-subtle block text-xs">{person.department}</span>
                      </TableCell>
                      <TableCell className="text-muted text-right font-mono text-xs">
                        {person.expected}h
                      </TableCell>
                      <TableCell
                        className={cn(
                          'text-right font-mono text-xs',
                          logged < person.expected - 8 && 'text-warning',
                        )}
                      >
                        {logged}h
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        {billable > 0 ? `${billable}h` : '—'}
                      </TableCell>
                      <TableCell className="text-muted text-right font-mono text-xs">
                        {internal}h
                      </TableCell>
                      <TableCell className="px-5">
                        <span className="flex gap-1.5">
                          {person.weeks.map((w) => {
                            const tone = weekTone(w, currentWeek);
                            const name = t('weekTitle', {
                              week: weekLabel(w.weekStart),
                              status: t(
                                `week.${
                                  tone === 'late'
                                    ? w.status === TimesheetStatus.Draft
                                      ? 'draft'
                                      : 'none'
                                    : tone
                                }`,
                              ),
                            });
                            const reopenable =
                              canReopen &&
                              w.timesheetId !== null &&
                              (tone === 'approved' || tone === 'submitted');
                            const square = cn('block size-[18px] rounded-[5px]', WEEK_COLOR[tone]);
                            return reopenable ? (
                              <button
                                key={w.weekStart}
                                type="button"
                                title={name}
                                aria-label={name}
                                className={cn(
                                  square,
                                  'hover:ring-foreground hover:ring-2 focus-visible:outline-2',
                                )}
                                onClick={() => setReopening({ person, week: w })}
                              />
                            ) : (
                              <span
                                key={w.weekStart}
                                title={name}
                                aria-label={name}
                                role="img"
                                className={square}
                              />
                            );
                          })}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <ul className="text-subtle flex flex-wrap gap-x-4 gap-y-1 text-xs">
                {(Object.keys(WEEK_COLOR) as WeekTone[]).map((tone) => (
                  <li key={tone} className="flex items-center gap-1.5">
                    <span aria-hidden className={cn('size-2.5 rounded-[3px]', WEEK_COLOR[tone])} />
                    {t(`legendItems.${tone}`)}
                  </li>
                ))}
                {canReopen ? <li>· {t('reopenHint')}</li> : null}
              </ul>
            </>
          )}
          <p className="text-subtle text-xs">{t('footnote')}</p>
        </>
      )}

      <ReopenDialog
        target={reopening}
        weekLabel={reopening ? weekLabel(reopening.week.weekStart) : ''}
        onClose={() => setReopening(null)}
      />
    </div>
  );
}

function ReopenDialog({
  target,
  weekLabel,
  onClose,
}: {
  target: { person: ReportPerson; week: ReportWeek } | null;
  weekLabel: string;
  onClose: () => void;
}) {
  const t = useTranslations('timesheets.report.reopen');
  const reopen = useReopenTimesheet();
  const [note, setNote] = useState('');

  async function confirm() {
    if (!target?.week.timesheetId) return;
    const result = await reopen.mutateAsync({ timesheetId: target.week.timesheetId, note });
    if (!result.ok) {
      toast.error(t(`errors.${result.code}`));
      return;
    }
    toast.success(t('done', { name: target.person.name }));
    setNote('');
    onClose();
  }

  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) {
          setNote('');
          onClose();
        }
      }}
    >
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>
            {t('title', { name: target?.person.name ?? '', week: weekLabel })}
          </DialogTitle>
          <DialogDescription>{t('body')}</DialogDescription>
        </DialogHeader>
        <Field label={t('note')} htmlFor="timesheet-reopen-note">
          <Textarea
            id="timesheet-reopen-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={RETURN_NOTE_MAX}
            showCount
          />
        </Field>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            variant="destructive"
            disabled={note.trim() === ''}
            loading={reopen.isPending}
            onClick={() => void confirm()}
          >
            {t('confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
      <span className="text-subtle text-xs">{label}</span>
      <span className={cn('font-display text-2xl font-semibold', tone)}>{value}</span>
      <span className="text-subtle truncate text-xs" title={hint}>
        {hint}
      </span>
    </div>
  );
}
