import { addDaysToDateOnly } from '@/shared/utils/date.utils';
import { CLOSED_DAYS, DAY_MAX_HOURS, HOURS_STEP } from '../constants/timesheets.constants';
import { RowKind, type DayKind } from '../enums/timesheets.enums';
import type { Entry, WeekRow } from '../schemas/timesheets.schema';

/** The Monday of the week a 'YYYY-MM-DD' day falls in. */
export function weekStartOf(day: string): string {
  const isoDow = new Date(`${day}T00:00:00Z`).getUTCDay() || 7;
  return addDaysToDateOnly(day, 1 - isoDow);
}

export const shiftWeek = (weekStart: string, weeks: number) =>
  addDaysToDateOnly(weekStart, weeks * 7);

/** Can this day hold hours? Holidays, leave and days outside employment can't. */
export const isOpenDay = (kind: DayKind) => !CLOSED_DAYS.includes(kind);

/**
 * What someone typed in a cell → hours. '' is 0; '7,5' works like '7.5'.
 * null: not a number, not a half hour, or more than a day.
 */
export function parseHours(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  if (clean === '') return 0;
  if (!/^\d{1,2}(\.\d)?$/.test(clean) && !/^\d{1,2}\.\d{2}$/.test(clean)) return null;
  const value = Number(clean);
  if (!Number.isFinite(value) || value < 0 || value > DAY_MAX_HOURS) return null;
  return Math.round(value / HOURS_STEP) === value / HOURS_STEP ? value : null;
}

/** 7.5 → '7.5', 8 → '8', 0 → ''. */
export const formatHours = (hours: number) => (hours === 0 ? '' : String(hours));

/** What the grid holds while someone types: row id → day → the text in the cell. */
export type Grid = Record<string, Record<string, string>>;

export function gridFromRows(rows: readonly Pick<WeekRow, 'id' | 'hours'>[]): Grid {
  return Object.fromEntries(
    rows.map((row) => [
      row.id,
      Object.fromEntries(Object.entries(row.hours).map(([day, h]) => [day, formatHours(h)])),
    ]),
  );
}

const hoursIn = (text: string | undefined) => parseHours(text ?? '') ?? 0;

export const rowTotal = (grid: Grid, rowId: string) =>
  Object.values(grid[rowId] ?? {}).reduce((sum, text) => sum + hoursIn(text), 0);

export const dayTotal = (grid: Grid, day: string) =>
  Object.values(grid).reduce((sum, row) => sum + hoursIn(row[day]), 0);

export const weekTotal = (grid: Grid) =>
  Object.keys(grid).reduce((sum, rowId) => sum + rowTotal(grid, rowId), 0);

/** Every cell with a valid, non-zero number, as entries for ts_week_save. */
export function toEntries(grid: Grid, rows: readonly Pick<WeekRow, 'id' | 'kind'>[]): Entry[] {
  const kindOf = new Map(rows.map((r) => [r.id, r.kind]));
  const entries: Entry[] = [];
  for (const [rowId, days] of Object.entries(grid)) {
    const kind = kindOf.get(rowId);
    if (!kind) continue;
    for (const [day, text] of Object.entries(days)) {
      const hours = parseHours(text);
      if (!hours) continue;
      entries.push(
        kind === RowKind.Project
          ? { projectId: rowId, day, hours }
          : { bucketId: rowId, day, hours },
      );
    }
  }
  return entries;
}

/** Cells that don't hold a valid number: the grid marks them and won't save. */
export function invalidCells(grid: Grid): string[] {
  const bad: string[] = [];
  for (const [rowId, days] of Object.entries(grid)) {
    for (const [day, text] of Object.entries(days)) {
      if (parseHours(text) === null) bad.push(`${rowId}:${day}`);
    }
  }
  return bad;
}

/** The week split three ways for the summary card. */
export function weekSplit(grid: Grid, rows: readonly Pick<WeekRow, 'id' | 'kind' | 'billable'>[]) {
  let billable = 0;
  let projects = 0;
  let internal = 0;
  for (const row of rows) {
    const total = rowTotal(grid, row.id);
    if (row.kind === RowKind.Project) {
      projects += total;
      if (row.billable) billable += total;
    } else {
      internal += total;
    }
  }
  return { billable, projects, internal };
}
