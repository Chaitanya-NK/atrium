import { DayKind, WorkMode } from '../enums/attendance.enums';
import type { MonthDay } from '../schemas/attendance.schema';

/** 525 → "8h 45m"; 60 → "1h"; 25 → "25m". */
export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${String(m).padStart(2, '0')}m`;
}

/** Whole minutes from one moment to another (never negative). */
export function minutesBetween(from: string, to: string): number {
  return Math.max(0, Math.floor((Date.parse(to) - Date.parse(from)) / 60000));
}

/** A moment as "HH:MM" on the clock of a time zone: the value a time input takes. */
export function clockTime(moment: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).formatToParts(new Date(moment));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('hour')}:${get('minute')}`;
}

/**
 * The month laid out in weeks, Monday first: null pads the days before the 1st and after the
 * last, so every row has seven cells.
 */
export function monthWeeks(days: readonly MonthDay[], weekStart: 0 | 1 = 1): (MonthDay | null)[][] {
  if (days.length === 0) return [];
  // 'YYYY-MM-DD' as UTC midnight: getUTCDay is the weekday whatever the browser's zone.
  const first = new Date(`${days[0]!.day}T00:00:00Z`).getUTCDay(); // 0 Sunday … 6 Saturday
  const lead = (first - weekStart + 7) % 7; // days before the 1st in the person's week
  const cells: (MonthDay | null)[] = [...Array<null>(lead).fill(null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (MonthDay | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export interface MonthStats {
  /** Days clocked in and out. */
  worked: number;
  office: number;
  remote: number;
  /** Average over worked days, in minutes; null with none. */
  averageMinutes: number | null;
  /** Past days that need a fix and have no request waiting. */
  toFix: number;
}

export function monthStats(days: readonly MonthDay[]): MonthStats {
  const worked = days.filter((d) => d.kind === DayKind.Worked);
  const minutes = worked.reduce((sum, d) => sum + (d.minutes ?? 0), 0);
  return {
    worked: worked.length,
    office: worked.filter((d) => d.mode === WorkMode.Office).length,
    remote: worked.filter((d) => d.mode === WorkMode.Remote).length,
    averageMinutes: worked.length ? Math.round(minutes / worked.length) : null,
    toFix: days.filter((d) => d.kind === DayKind.Missing && d.fixStatus !== 'pending').length,
  };
}
