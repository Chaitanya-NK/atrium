import type { ReportRow } from '../schemas/attendance.schema';
import { formatMinutes } from './attendance.utils';

export interface ReportTotals {
  people: number;
  /** Days worked out of days expected, leave left out: 0–100, or null with nothing expected. */
  attendancePercent: number | null;
  /** Remote days out of days worked: 0–100, or null with none worked. */
  remotePercent: number | null;
  /** Days with no clock-out, still to fix. */
  missing: number;
}

const percent = (part: number, whole: number) =>
  whole > 0 ? Math.round((part / whole) * 100) : null;

export function reportTotals(rows: readonly ReportRow[]): ReportTotals {
  const sum = (pick: (r: ReportRow) => number) => rows.reduce((total, r) => total + pick(r), 0);
  const worked = sum((r) => r.worked);
  return {
    people: rows.length,
    attendancePercent: percent(
      worked,
      sum((r) => r.workingDays - r.leave),
    ),
    remotePercent: percent(
      sum((r) => r.remote),
      worked,
    ),
    missing: sum((r) => r.missing),
  };
}

/** Average minutes over days with both a clock-in and a clock-out; null with none. */
export function averageMinutes(row: ReportRow): number | null {
  const complete = row.worked - row.missing;
  return complete > 0 ? Math.round(row.totalMinutes / complete) : null;
}

export interface CsvHeadings {
  code: string;
  name: string;
  department: string;
  workingDays: string;
  worked: string;
  office: string;
  remote: string;
  leave: string;
  absent: string;
  missing: string;
  average: string;
}

/** Quotes a value when Excel would otherwise split or misread it. */
function cell(value: string | number): string {
  const text = String(value);
  // A leading = + - @ would run as a formula in a spreadsheet: make it plain text.
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** One row per person, in the order given, with a heading row. CRLF line ends, as Excel expects. */
export function reportCsv(rows: readonly ReportRow[], headings: CsvHeadings): string {
  const lines = [
    [
      headings.code,
      headings.name,
      headings.department,
      headings.workingDays,
      headings.worked,
      headings.office,
      headings.remote,
      headings.leave,
      headings.absent,
      headings.missing,
      headings.average,
    ],
    ...rows.map((r) => {
      const avg = averageMinutes(r);
      return [
        r.empCode,
        r.name,
        r.department,
        r.workingDays,
        r.worked,
        r.office,
        r.remote,
        r.leave,
        r.absent,
        r.missing,
        avg === null ? '' : formatMinutes(avg),
      ];
    }),
  ];
  return lines.map((line) => line.map(cell).join(',')).join('\r\n') + '\r\n';
}
