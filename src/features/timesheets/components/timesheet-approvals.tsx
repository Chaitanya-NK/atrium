'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from '@kineticui/ui';
import { cn } from '@kineticui/core';
import { PersonAvatar } from '@/features/people';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { RETURN_NOTE_MAX } from '../constants/timesheets.constants';
import { RowKind } from '../enums/timesheets.enums';
import {
  useDecideTimesheet,
  useMissingTimesheets,
  useTimesheetApprovals,
} from '../hooks/use-timesheets';
import type { TimesheetApproval } from '../schemas/timesheets.schema';
import { useWeekLabel } from '../hooks/use-week-label';
import { isOpenDay, shiftWeek, weekStartOf } from '../utils/timesheets.utils';

/** A project this many hours past its plan is pointed out to the manager. */
const OVER_PLAN_HOURS = 2;

/** Timesheets waiting for this person, and last week's missing ones, on the Approvals page. */
export function TimesheetApprovals({ today }: { today: string }) {
  const t = useTranslations('timesheets.approvals');
  const format = useFormatter();
  const label = useWeekLabel();
  const approvals = useTimesheetApprovals();
  const decide = useDecideTimesheet();
  const lastWeek = shiftWeek(weekStartOf(today), -1);
  const missing = useMissingTimesheets(lastWeek);
  const [open, setOpen] = useState<string | null>(null);
  const [returning, setReturning] = useState<TimesheetApproval | null>(null);
  const [note, setNote] = useState('');

  const when = (moment: string) =>
    format.dateTime(new Date(moment), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: APP_TIME_ZONE,
    });

  async function handle(sheet: TimesheetApproval, decision: 'approve' | 'return', reason?: string) {
    const result = await decide.mutateAsync({ timesheetId: sheet.id, decision, note: reason });
    if (!result.ok) {
      toast.error(t(`errors.${result.code}`));
      return;
    }
    toast.success(t(decision === 'approve' ? 'approved' : 'returned', { name: sheet.name }));
    setReturning(null);
    setNote('');
  }

  const list = approvals.data?.approvals ?? [];
  const late = missing.data?.people ?? [];

  return (
    <section aria-label={t('title')} className="flex flex-col gap-3">
      <h2 className="font-display text-lg font-semibold">{t('title')}</h2>
      {list.length === 0 ? (
        <p className="text-subtle text-sm">{approvals.isPending ? '…' : t('none')}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((sheet) => {
            const short = sheet.expected - sheet.total;
            const over = sheet.rows.filter(
              (r) => r.planned !== null && r.total > r.planned + OVER_PLAN_HOURS,
            );
            const expanded = open === sheet.id;
            return (
              <li
                key={sheet.id}
                className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-4"
              >
                <div className="flex flex-wrap items-center gap-4">
                  <PersonAvatar
                    id={sheet.employeeId}
                    name={sheet.name}
                    photoVersion={sheet.photoVersion}
                    size="md"
                  />
                  <div className="min-w-[220px] flex-1">
                    <p className="text-sm">
                      <span className="font-semibold">{sheet.name}</span> ·{' '}
                      {t('week', { week: label(sheet.weekStart) })}
                    </p>
                    <p className="text-subtle text-xs">
                      {sheet.title}
                      {sheet.submittedAt
                        ? ` · ${t('submittedOn', { when: when(sheet.submittedAt) })}`
                        : ''}
                    </p>
                  </div>
                  <span className="flex flex-col items-end">
                    <span
                      className={cn(
                        'font-display text-xl font-semibold',
                        short > 0 && 'text-warning',
                      )}
                    >
                      {sheet.total}h
                    </span>
                    <span className="text-subtle text-xs">
                      {t('of', { hours: sheet.expected })}
                    </span>
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-expanded={expanded}
                    onClick={() => setOpen(expanded ? null : sheet.id)}
                  >
                    {expanded ? t('hideDays') : t('showDays')}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setReturning(sheet)}>
                    {t('return')}
                  </Button>
                  <Button
                    size="sm"
                    loading={
                      decide.isPending &&
                      decide.variables?.timesheetId === sheet.id &&
                      decide.variables.decision === 'approve'
                    }
                    onClick={() => void handle(sheet, 'approve')}
                  >
                    {t('approve')}
                  </Button>
                </div>
                <ul className="flex flex-wrap gap-2">
                  {sheet.rows
                    .filter((r) => r.total > 0)
                    .map((r) => (
                      <li
                        key={r.id}
                        className={cn(
                          'rounded-full px-2.5 py-1 text-xs',
                          over.includes(r)
                            ? 'bg-warning-soft text-warning'
                            : 'bg-surface-raised text-muted',
                        )}
                      >
                        <span className="font-mono text-[11px]">{r.code}</span> {r.total}h
                        {r.kind === RowKind.Project && r.billable ? ' · billable' : ''}
                      </li>
                    ))}
                </ul>
                {short > 0 || over.length > 0 ? (
                  <p className="text-warning text-xs">
                    {[
                      short > 0 ? t('short', { hours: short }) : null,
                      ...over.map((r) =>
                        t('overPlan', { code: r.code, hours: r.total - (r.planned ?? 0) }),
                      ),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                ) : null}
                {expanded ? <DaysTable sheet={sheet} /> : null}
              </li>
            );
          })}
        </ul>
      )}

      {late.length > 0 ? (
        <>
          <h3 className="text-muted mt-2 text-sm font-medium">
            {t('missingTitle', { week: label(lastWeek) })}
          </h3>
          <ul className="flex flex-col gap-2">
            {late.map((p) => (
              <li
                key={p.employeeId}
                className="border-border flex items-center gap-3 rounded-2xl border border-dashed px-4 py-3"
              >
                <PersonAvatar
                  id={p.employeeId}
                  name={p.name}
                  photoVersion={p.photoVersion}
                  size="sm"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{p.name}</span>
                  <span className="text-subtle block text-xs">
                    {p.draftHours > 0
                      ? t('missingDraft', { hours: p.draftHours })
                      : t('missingNothing')}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <Dialog
        open={returning !== null}
        onOpenChange={(next) => {
          if (!next) {
            setReturning(null);
            setNote('');
          }
        }}
      >
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t('returnTitle', { name: returning?.name ?? '' })}</DialogTitle>
            <DialogDescription>{t('returnHint')}</DialogDescription>
          </DialogHeader>
          <Field label={t('returnNote')} htmlFor="timesheet-return-note">
            <Textarea
              id="timesheet-return-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={RETURN_NOTE_MAX}
              showCount
            />
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setReturning(null)}>
              {t('cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={note.trim() === ''}
              loading={decide.isPending}
              onClick={() => returning && void handle(returning, 'return', note)}
            >
              {t('return')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function DaysTable({ sheet }: { sheet: TimesheetApproval }) {
  const format = useFormatter();
  const tg = useTranslations('timesheets.grid');
  const head = (day: string) =>
    format.dateTime(parseDateOnly(day), {
      weekday: 'short',
      day: 'numeric',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  return (
    <Table density="compact" withBorder={false} style={{ minWidth: 640 }}>
      <TableHead>
        <TableRow>
          <TableHeader>{tg('project')}</TableHeader>
          {sheet.days.map((d) => (
            <TableHeader key={d.day} className="text-center" title={d.label ?? undefined}>
              {head(d.day)}
            </TableHeader>
          ))}
          <TableHeader className="text-right">{tg('total')}</TableHeader>
        </TableRow>
      </TableHead>
      <TableBody>
        {sheet.rows
          .filter((r) => r.total > 0)
          .map((r) => (
            <TableRow key={r.id}>
              <TableCell>{r.name}</TableCell>
              {sheet.days.map((d) => {
                const h = r.hours[d.day] ?? 0;
                return (
                  <TableCell
                    key={d.day}
                    className={cn('text-center font-mono text-xs', h === 0 && 'text-subtle')}
                  >
                    {isOpenDay(d.kind) ? (h > 0 ? h : '·') : '—'}
                  </TableCell>
                );
              })}
              <TableCell className="text-right font-mono text-xs">{r.total}h</TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}
