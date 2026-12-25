'use client';

import { useFormatter, useTranslations } from 'next-intl';
import {
  Button,
  CloseButton,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
  Table,
  TableBody,
  TableCell,
  TableFoot,
  TableHead,
  TableHeader,
  TableRow,
} from '@kineticui/ui';
import { PlusIcon } from '@kineticui/icons';
import { cn } from '@kineticui/core';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { DayKind, RowKind } from '../enums/timesheets.enums';
import type { Bucket, WeekDay, WeekRow } from '../schemas/timesheets.schema';
import {
  dayTotal,
  isOpenDay,
  parseHours,
  rowTotal,
  weekTotal,
  type Grid,
} from '../utils/timesheets.utils';

interface WeekGridProps {
  weekLabel: string;
  days: readonly WeekDay[];
  rows: readonly WeekRow[];
  grid: Grid;
  editable: boolean;
  /** Hours a working day is expected to hold, to colour the day totals. */
  dayHours: number;
  /** Internal time not on the grid yet, for the "+ Internal time" menu. */
  addable: readonly Bucket[];
  onChange: (rowId: string, day: string, text: string) => void;
  onAddBucket: (bucket: Bucket) => void;
  onRemoveBucket: (rowId: string) => void;
}

/** The week: one row per project or internal time, one column per day. */
export function WeekGrid({
  weekLabel,
  days,
  rows,
  grid,
  editable,
  dayHours,
  addable,
  onChange,
  onAddBucket,
  onRemoveBucket,
}: WeekGridProps) {
  const t = useTranslations('timesheets.grid');
  const format = useFormatter();
  const dow = (day: string) =>
    format.dateTime(parseDateOnly(day), { weekday: 'short', timeZone: DATE_ONLY_TIME_ZONE });
  const num = (day: string) =>
    format.dateTime(parseDateOnly(day), { day: 'numeric', timeZone: DATE_ONLY_TIME_ZONE });
  const offDay = (kind: DayKind) => kind !== DayKind.Work;

  return (
    <Table aria-label={t('label', { week: weekLabel })} style={{ minWidth: 780 }}>
      <TableHead>
        <TableRow>
          <TableHeader className="px-5">{t('project')}</TableHeader>
          {days.map((d) => (
            <TableHeader
              key={d.day}
              className={cn('w-[68px] px-1 text-center', offDay(d.kind) && 'bg-surface-raised/40')}
              title={d.label ?? undefined}
            >
              <span className="flex flex-col items-center gap-0.5">
                <span>{dow(d.day)}</span>
                <span
                  className={cn(
                    'tracking-normal normal-case',
                    d.kind === DayKind.Holiday || d.kind === DayKind.Leave ? 'text-info' : '',
                  )}
                >
                  {num(d.day)}
                </span>
              </span>
            </TableHeader>
          ))}
          <TableHeader className="px-5 text-right">{t('total')}</TableHeader>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.length === 0 ? (
          <TableRow>
            <TableCell colSpan={days.length + 2} className="text-muted px-5 py-6 text-center">
              {t('noRows')}
            </TableCell>
          </TableRow>
        ) : null}
        {rows.map((row) => {
          const total = rowTotal(grid, row.id);
          return (
            <TableRow key={row.id}>
              <TableCell className="px-5 py-2">
                <span className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      'bg-surface-raised shrink-0 rounded-md px-1.5 py-1 font-mono text-[11px] font-semibold',
                      row.kind === RowKind.Project ? 'text-accent' : 'text-muted',
                    )}
                  >
                    {row.code}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{row.name}</span>
                    <span className="text-subtle block truncate text-[11px]">
                      {row.kind === RowKind.Bucket
                        ? t('internal')
                        : [row.role, row.billable ? t('billable') : null]
                            .filter(Boolean)
                            .join(' · ')}
                    </span>
                  </span>
                  {editable && row.kind === RowKind.Bucket && total === 0 ? (
                    <CloseButton
                      size="sm"
                      aria-label={t('remove', { name: row.name })}
                      onClick={() => onRemoveBucket(row.id)}
                    />
                  ) : null}
                </span>
              </TableCell>
              {days.map((d) => {
                const open = isOpenDay(d.kind);
                const text = grid[row.id]?.[d.day] ?? '';
                return (
                  <TableCell
                    key={d.day}
                    className={cn(
                      'px-1 py-2 text-center',
                      offDay(d.kind) && 'bg-surface-raised/40',
                    )}
                  >
                    {open ? (
                      <Input
                        aria-label={t('cell', {
                          row: row.name,
                          day: `${dow(d.day)} ${num(d.day)}`,
                        })}
                        inputMode="decimal"
                        autoComplete="off"
                        value={text}
                        disabled={!editable}
                        invalid={parseHours(text) === null}
                        onChange={(e) => onChange(row.id, d.day, e.target.value)}
                        wrapperClassName="mx-auto h-9 w-14 rounded-lg px-0"
                        className="text-center font-mono text-sm"
                      />
                    ) : (
                      <span className="text-subtle" aria-label={d.label ?? undefined}>
                        —
                      </span>
                    )}
                  </TableCell>
                );
              })}
              <TableCell className="px-5 py-2 text-right">
                <span className="flex flex-col items-end font-mono">
                  <span className="text-sm">{total}h</span>
                  <span className="text-subtle text-[10px]">
                    {row.planned !== null ? t('plan', { hours: row.planned }) : t('internal')}
                  </span>
                </span>
              </TableCell>
            </TableRow>
          );
        })}
        {editable && addable.length > 0 ? (
          <TableRow>
            <TableCell colSpan={days.length + 2} className="px-5 py-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="border-border border border-dashed">
                    <PlusIcon size={14} aria-hidden /> {t('addInternal')}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {addable.map((bucket) => (
                    <DropdownMenuItem key={bucket.id} onSelect={() => onAddBucket(bucket)}>
                      {bucket.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        ) : null}
      </TableBody>
      <TableFoot>
        <TableRow>
          <TableCell className="px-5 font-semibold">{t('dayTotal')}</TableCell>
          {days.map((d) => {
            const total = dayTotal(grid, d.day);
            return (
              <TableCell
                key={d.day}
                className={cn(
                  'px-1 text-center font-mono text-xs',
                  offDay(d.kind) && 'bg-surface-raised/40',
                )}
              >
                {d.kind === DayKind.Holiday || d.kind === DayKind.Leave ? (
                  <span className="text-info text-[11px]">{t(d.kind)}</span>
                ) : total > 0 ? (
                  <span
                    className={cn(
                      d.kind !== DayKind.Work
                        ? 'text-muted'
                        : total >= dayHours
                          ? 'text-success'
                          : 'text-warning',
                      total > dayHours * 1.5 && 'text-danger',
                    )}
                  >
                    {total}h
                  </span>
                ) : null}
              </TableCell>
            );
          })}
          <TableCell className="text-accent font-display px-5 text-right text-lg font-semibold">
            {weekTotal(grid)}h
          </TableCell>
        </TableRow>
      </TableFoot>
    </Table>
  );
}
