'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Badge,
  Button,
  DataList,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Progress,
  Skeleton,
  toast,
  type BadgeProps,
} from '@kineticui/ui';
import { ChevronLeftIcon, ChevronRightIcon, TimerIcon } from '@kineticui/icons';
import { ApiError } from '@/shared/lib/api-error';
import { ROUTES } from '@/shared/constants/routes';
import { WeekGrid } from '../components/week-grid';
import { useWeekLabel } from '../hooks/use-week-label';
import { SAVE_DELAY_MS } from '../constants/timesheets.constants';
import { DayKind, RowKind, TimesheetStatus } from '../enums/timesheets.enums';
import { useMyWeeks, useSaveWeek, useSubmitWeek, useWeek } from '../hooks/use-timesheets';
import type { Bucket, Week, WeekRow } from '../schemas/timesheets.schema';
import {
  gridFromRows,
  invalidCells,
  rowTotal,
  shiftWeek,
  toEntries,
  weekSplit,
  weekStartOf,
  weekTotal,
  type Grid,
} from '../utils/timesheets.utils';

export const STATUS_BADGE: Record<TimesheetStatus, BadgeProps['variant']> = {
  [TimesheetStatus.Draft]: 'neutral',
  [TimesheetStatus.Submitted]: 'info',
  [TimesheetStatus.Approved]: 'success',
  [TimesheetStatus.Returned]: 'warning',
};

type SaveState = 'saved' | 'saving' | 'unsaved' | 'invalid' | 'error';

export function TimesheetScreen({ today }: { today: string }) {
  const t = useTranslations('timesheets');
  const params = useSearchParams();
  const router = useRouter();
  const current = weekStartOf(today);
  const asked = params.get('week');
  const weekStart =
    asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) && weekStartOf(asked) === asked && asked <= current
      ? asked
      : current;
  const week = useWeek(weekStart);
  const label = useWeekLabel();

  const go = (next: string) =>
    router.replace(next === current ? ROUTES.timesheet : `${ROUTES.timesheet}?week=${next}`);

  const nav = (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        aria-label={t('previousWeek')}
        onClick={() => go(shiftWeek(weekStart, -1))}
      >
        <ChevronLeftIcon size={15} aria-hidden />
      </Button>
      <span className="min-w-[150px] text-center text-sm font-semibold">{label(weekStart)}</span>
      <Button
        variant="outline"
        size="sm"
        aria-label={t('nextWeek')}
        disabled={weekStart >= current}
        onClick={() => go(shiftWeek(weekStart, 1))}
      >
        <ChevronRightIcon size={15} aria-hidden />
      </Button>
      {weekStart !== current ? (
        <Button variant="ghost" size="sm" onClick={() => go(current)}>
          {t('thisWeek')}
        </Button>
      ) : null}
    </div>
  );

  if (week.isPending) {
    return (
      <Shell title={t('title')} subtitle={t('subtitleNoManager')} nav={nav}>
        <Skeleton className="h-80 rounded-2xl" />
      </Shell>
    );
  }
  if (week.isError) {
    const notEmployee = week.error instanceof ApiError && week.error.code === 'not_found';
    return (
      <Shell title={t('title')} subtitle={t('subtitleNoManager')} nav={nav}>
        <EmptyState
          icon={<TimerIcon />}
          title={notEmployee ? t('notEmployeeTitle') : t('errorTitle')}
          description={notEmployee ? t('notEmployeeBody') : t('errorBody')}
        />
      </Shell>
    );
  }

  return (
    <WeekEditor
      // A new week, or one whose status changed, starts from what the server holds.
      key={`${week.data.weekStart}-${week.data.status}`}
      week={week.data}
      weekLabel={label(weekStart)}
      nav={nav}
      onOpenWeek={go}
    />
  );
}

function Shell({
  title,
  subtitle,
  nav,
  actions,
  children,
}: {
  title: string;
  subtitle: string;
  nav: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="text-muted mt-1">{subtitle}</p>
        </div>
        {nav}
        {actions}
      </header>
      {children}
    </div>
  );
}

function WeekEditor({
  week,
  weekLabel,
  nav,
  onOpenWeek,
}: {
  week: Week;
  weekLabel: string;
  nav: React.ReactNode;
  onOpenWeek: (weekStart: string) => void;
}) {
  const t = useTranslations('timesheets');
  const save = useSaveWeek();
  const submit = useSubmitWeek();
  const editable =
    week.status === TimesheetStatus.Draft || week.status === TimesheetStatus.Returned;

  const [grid, setGrid] = useState<Grid>(() => gridFromRows(week.rows));
  const [added, setAdded] = useState<Bucket[]>([]);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [confirming, setConfirming] = useState(false);
  const lastSaved = useRef(JSON.stringify(toEntries(gridFromRows(week.rows), week.rows)));

  const rows: WeekRow[] = useMemo(
    () => [
      ...week.rows,
      ...added.map((b) => ({
        kind: RowKind.Bucket,
        id: b.id,
        code: b.code,
        name: b.name,
        billable: false,
        role: null,
        allocation: null,
        planned: null,
        hours: {},
        total: 0,
      })),
    ],
    [week.rows, added],
  );
  const shown = new Set(rows.map((r) => r.id));
  const addable = week.buckets.filter((b) => !shown.has(b.id));

  const workDays = week.days.filter((d) => d.kind === DayKind.Work).length;
  const dayHours = workDays > 0 ? week.expected / workDays : 8;
  const total = weekTotal(grid);
  const split = weekSplit(grid, rows);

  async function persist(): Promise<boolean> {
    if (invalidCells(grid).length > 0) {
      setSaveState('invalid');
      return false;
    }
    const entries = toEntries(grid, rows);
    const body = JSON.stringify(entries);
    if (body === lastSaved.current) {
      setSaveState('saved');
      return true;
    }
    setSaveState('saving');
    const result = await save.mutateAsync({ weekStart: week.weekStart, entries });
    if (!result.ok) {
      setSaveState('error');
      toast.error(t(`errors.${result.code}`));
      return false;
    }
    lastSaved.current = body;
    setSaveState('saved');
    return true;
  }

  // Save a moment after the last change.
  const persistRef = useRef(persist);
  useEffect(() => {
    persistRef.current = persist;
  });
  useEffect(() => {
    if (!editable) return;
    if (
      JSON.stringify(toEntries(grid, rows)) === lastSaved.current &&
      invalidCells(grid).length === 0
    ) {
      return;
    }
    setSaveState(invalidCells(grid).length > 0 ? 'invalid' : 'unsaved');
    const timer = setTimeout(() => void persistRef.current(), SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [grid, rows, editable]);

  async function handleSubmit() {
    if (!(await persist())) return;
    const result = await submit.mutateAsync({ weekStart: week.weekStart });
    if (!result.ok) {
      toast.error(t(`errors.${result.code}`));
      return;
    }
    setConfirming(false);
    toast.success(t('submitted'));
  }

  const manager = week.managerName;
  const status = (
    <span className="flex items-center gap-2">
      <Badge variant={STATUS_BADGE[week.status]}>{t(`status.${week.status}`)}</Badge>
      {editable ? <span className="text-subtle text-xs">{t(`save.${saveState}`)}</span> : null}
    </span>
  );

  return (
    <Shell
      title={t('title')}
      subtitle={manager ? t('subtitle', { manager }) : t('subtitleNoManager')}
      nav={nav}
      actions={
        <>
          {status}
          {editable ? (
            <Button onClick={() => setConfirming(true)} disabled={total === 0}>
              {t('submit')}
            </Button>
          ) : null}
        </>
      }
    >
      {week.status === TimesheetStatus.Returned ? (
        <div
          role="status"
          className="border-warning/40 bg-warning-soft rounded-xl border px-4 py-3 text-sm"
        >
          <p className="text-warning font-semibold">
            {week.decidedBy
              ? t('returnedTitle', { name: week.decidedBy })
              : t('returnedTitleUnknown')}
          </p>
          {week.returnNote ? <p className="text-muted mt-0.5">“{week.returnNote}”</p> : null}
        </div>
      ) : week.status === TimesheetStatus.Submitted ? (
        <p className="text-muted text-sm">
          {manager ? t('submittedNote', { name: manager }) : t('submittedNoteUnknown')}
        </p>
      ) : week.status === TimesheetStatus.Approved ? (
        <p className="text-muted text-sm">
          {week.decidedBy ? t('approvedNote', { name: week.decidedBy }) : t('approvedNoteUnknown')}
        </p>
      ) : null}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-3">
          <WeekGrid
            weekLabel={weekLabel}
            days={week.days}
            rows={rows}
            grid={grid}
            editable={editable}
            dayHours={dayHours}
            addable={addable}
            onChange={(rowId, day, text) =>
              setGrid((g) => ({ ...g, [rowId]: { ...g[rowId], [day]: text } }))
            }
            onAddBucket={(bucket) => setAdded((list) => [...list, bucket])}
            onRemoveBucket={(rowId) => {
              setAdded((list) => list.filter((b) => b.id !== rowId));
              setGrid((g) => {
                const next = { ...g };
                delete next[rowId];
                return next;
              });
            }}
          />
          <p className="text-subtle text-xs">{t('grid.hint')}</p>
          <RecentWeeks current={week.weekStart} onOpen={onOpenWeek} />
        </div>

        <aside className="flex flex-col gap-4">
          <section
            aria-labelledby="week-summary"
            className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5"
          >
            <h2 id="week-summary" className="font-semibold">
              {t('summary.title')}
            </h2>
            <p className="flex items-baseline gap-2">
              <span className="font-display text-3xl font-semibold">{total}h</span>
              <span className="text-subtle text-sm">
                {t('summary.of', { hours: week.expected })}
              </span>
            </p>
            <Progress
              size="sm"
              value={week.expected > 0 ? Math.min(100, (total / week.expected) * 100) : 0}
              aria-label={t('summary.title')}
            />
            <DataList
              size="sm"
              divided={false}
              labelWidth={110}
              items={[
                {
                  label: t('summary.workingDays'),
                  value: t('summary.workingDaysValue', { count: workDays }),
                },
                {
                  label: t('summary.billable'),
                  value: t('summary.hours', { hours: split.billable }),
                },
                {
                  label: t('summary.projects'),
                  value: t('summary.hours', { hours: split.projects }),
                },
                {
                  label: t('summary.internal'),
                  value: t('summary.hours', { hours: split.internal }),
                },
              ]}
            />
          </section>
          <PlanCard rows={rows} grid={grid} />
        </aside>
      </div>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t('submitDialog.title', { week: weekLabel })}</DialogTitle>
            <DialogDescription>
              {manager ? t('submitDialog.body', { manager }) : t('submitDialog.bodyNoManager')}
            </DialogDescription>
          </DialogHeader>
          <DataList
            size="sm"
            labelWidth={200}
            items={[
              ...rows
                .filter((r) => rowTotal(grid, r.id) > 0)
                .map((r) => ({
                  label: r.billable ? `${r.name} · ${t('grid.billable')}` : r.name,
                  value: <span className="font-mono">{rowTotal(grid, r.id)}h</span>,
                })),
              {
                label: (
                  <span className="text-foreground font-semibold">{t('submitDialog.total')}</span>
                ),
                value: <span className="text-accent font-mono">{total}h</span>,
              },
            ]}
          />
          {total < week.expected ? (
            <p className="text-warning text-sm">
              {t('submitDialog.short', { hours: week.expected - total, expected: week.expected })}
            </p>
          ) : null}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              {t('submitDialog.cancel')}
            </Button>
            <Button
              loading={submit.isPending || save.isPending}
              onClick={() => void handleSubmit()}
            >
              {t('submitDialog.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}

function PlanCard({ rows, grid }: { rows: readonly WeekRow[]; grid: Grid }) {
  const t = useTranslations('timesheets.summary');
  const planned = rows.filter((r) => r.kind === RowKind.Project && r.planned !== null);
  if (planned.length === 0) return null;
  const shares = planned.reduce((sum, r) => sum + (r.allocation ?? 0), 0);
  return (
    <section
      aria-labelledby="week-plan"
      className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5"
    >
      <h2 id="week-plan" className="font-semibold">
        {t('planTitle')}
      </h2>
      {shares > 100 ? <p className="text-subtle text-sm">{t('planOver')}</p> : null}
      {planned.map((r) => {
        const logged = rowTotal(grid, r.id);
        const plan = r.planned ?? 0;
        return (
          <div key={r.id} className="flex flex-col gap-1.5 text-sm">
            <span className="flex justify-between gap-2">
              <span className="truncate">{r.name}</span>
              <span className="text-muted font-mono text-xs">
                {t('planValue', { logged, planned: plan })}
              </span>
            </span>
            <Progress
              size="sm"
              value={plan > 0 ? Math.min(100, (logged / plan) * 100) : 0}
              aria-label={r.name}
            />
          </div>
        );
      })}
    </section>
  );
}

function RecentWeeks({ current, onOpen }: { current: string; onOpen: (week: string) => void }) {
  const t = useTranslations('timesheets');
  const weeks = useMyWeeks();
  const label = useWeekLabel();
  const list = (weeks.data?.weeks ?? []).filter((w) => w.weekStart !== current);
  return (
    <section
      aria-labelledby="recent-weeks"
      className="border-border bg-surface flex flex-col gap-1 rounded-2xl border p-5"
    >
      <h2 id="recent-weeks" className="mb-2 font-semibold">
        {t('recent.title')}
      </h2>
      {list.length === 0 ? (
        <p className="text-subtle text-sm">{weeks.isPending ? '…' : t('recent.empty')}</p>
      ) : (
        <ul className="divide-border divide-y">
          {list.map((w) => (
            <li key={w.weekStart}>
              <Link
                href={`${ROUTES.timesheet}?week=${w.weekStart}`}
                onClick={(e) => {
                  e.preventDefault();
                  onOpen(w.weekStart);
                }}
                aria-label={t('recent.open', { week: label(w.weekStart) })}
                className="hover:bg-surface-raised -mx-2 flex flex-wrap items-center gap-4 rounded-lg px-2 py-2.5 text-sm"
              >
                <span className="w-36">{label(w.weekStart)}</span>
                <span className="w-14 font-mono">{w.total}h</span>
                <span className="text-subtle min-w-0 flex-1 truncate text-xs">
                  {w.status === TimesheetStatus.Returned && w.returnNote ? `“${w.returnNote}”` : ''}
                </span>
                <Badge variant={STATUS_BADGE[w.status]}>{t(`status.${w.status}`)}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
