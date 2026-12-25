import { addDaysToDateOnly, monthRange, shiftMonth } from '@/shared/utils/date.utils';
import { toCsv } from '@/shared/utils/csv.utils';
import { HoursRange, RowKind, TimesheetStatus } from '../enums/timesheets.enums';
import type { ProjectHoursPerson, ReportLine, ReportPerson } from '../schemas/timesheets.schema';
import { shiftWeek, weekStartOf } from './timesheets.utils';

// ---- The project Hours tab ----

/** The days a range covers, around an anchor day. "Since start" runs from the start to today. */
export function hoursRange(
  range: HoursRange,
  anchor: string,
  projectStart: string,
  today: string,
): { from: string; to: string } {
  if (range === HoursRange.Week) {
    const from = weekStartOf(anchor);
    return { from, to: addDaysToDateOnly(from, 6) };
  }
  if (range === HoursRange.Month) return monthRange(anchor.slice(0, 7));
  return { from: projectStart < today ? projectStart : today, to: today };
}

/** The anchor one week or month earlier (delta -1) or later (+1). */
export function shiftAnchor(range: HoursRange, anchor: string, delta: number): string {
  if (range === HoursRange.Week) return shiftWeek(weekStartOf(anchor), delta);
  if (range === HoursRange.Month) return `${shiftMonth(anchor.slice(0, 7), delta)}-01`;
  return anchor;
}

export function projectHoursTotals(people: readonly ProjectHoursPerson[]) {
  return people.reduce(
    (t, p) => ({
      planned: t.planned + p.planned,
      logged: t.logged + p.logged,
      waiting: t.waiting + p.waiting,
    }),
    { planned: 0, logged: 0, waiting: 0 },
  );
}

export interface ProjectHoursHeadings {
  name: string;
  role: string;
  share: string;
  planned: string;
  logged: string;
  waiting: string;
}

export function projectHoursCsv(
  people: readonly ProjectHoursPerson[],
  h: ProjectHoursHeadings,
): string {
  return toCsv([
    [h.name, h.role, h.share, h.planned, h.logged, h.waiting],
    ...people.map((p) => [
      p.name,
      p.role ?? '',
      p.allocation ?? '',
      p.planned,
      p.logged,
      p.waiting,
    ]),
  ]);
}

// ---- The Timesheet report ----

const inDepartment = (department: string | null) => (x: { department: string }) =>
  department === null || x.department === department;

export interface ReportProjectRow {
  rowId: string;
  kind: RowKind;
  code: string;
  name: string;
  client: string | null;
  billable: boolean;
  people: number;
  hours: number;
}

/** Hours by project (biggest first), then internal time. */
export function reportByProject(
  lines: readonly ReportLine[],
  department: string | null,
): ReportProjectRow[] {
  const rows = new Map<string, ReportProjectRow & { who: Set<string> }>();
  for (const l of lines.filter(inDepartment(department))) {
    const row = rows.get(l.rowId) ?? {
      rowId: l.rowId,
      kind: l.rowKind,
      code: l.code,
      name: l.rowName,
      client: l.client,
      billable: l.billable,
      people: 0,
      hours: 0,
      who: new Set<string>(),
    };
    row.hours += l.hours;
    row.who.add(l.employeeId);
    rows.set(l.rowId, row);
  }
  return [...rows.values()]
    .map(({ who, ...row }) => ({ ...row, people: who.size }))
    .sort(
      (a, b) =>
        (a.kind === RowKind.Project ? 0 : 1) - (b.kind === RowKind.Project ? 0 : 1) ||
        b.hours - a.hours,
    );
}

export interface ReportPersonRow {
  person: ReportPerson;
  logged: number;
  billable: number;
  internal: number;
}

export function reportByPerson(
  people: readonly ReportPerson[],
  lines: readonly ReportLine[],
  department: string | null,
): ReportPersonRow[] {
  const sums = new Map<string, { logged: number; billable: number; internal: number }>();
  for (const l of lines) {
    const s = sums.get(l.employeeId) ?? { logged: 0, billable: 0, internal: 0 };
    s.logged += l.hours;
    if (l.billable) s.billable += l.hours;
    if (l.rowKind === RowKind.Bucket) s.internal += l.hours;
    sums.set(l.employeeId, s);
  }
  return people.filter(inDepartment(department)).map((person) => ({
    person,
    ...(sums.get(person.id) ?? { logged: 0, billable: 0, internal: 0 }),
  }));
}

/** A week is due once it has ended: it's before the current one. */
export const isDue = (weekStart: string, currentWeek: string) => weekStart < currentWeek;

/** The four counts above the report. */
export function reportTotals(
  people: readonly ReportPerson[],
  lines: readonly ReportLine[],
  department: string | null,
  currentWeek: string,
) {
  const shown = people.filter(inDepartment(department));
  const ids = new Set(shown.map((p) => p.id));
  const mine = lines.filter((l) => ids.has(l.employeeId));
  const logged = mine.reduce((s, l) => s + l.hours, 0);
  const billable = mine.filter((l) => l.billable).reduce((s, l) => s + l.hours, 0);
  const waiting = shown.flatMap((p) =>
    p.weeks.filter((w) => w.status === TimesheetStatus.Submitted),
  ).length;
  const late = shown.filter((p) =>
    p.weeks.some(
      (w) =>
        isDue(w.weekStart, currentWeek) &&
        (w.status === null ||
          w.status === TimesheetStatus.Draft ||
          w.status === TimesheetStatus.Returned),
    ),
  );
  const lateWeeks = shown.flatMap((p) =>
    p.weeks.filter(
      (w) =>
        isDue(w.weekStart, currentWeek) &&
        (w.status === null ||
          w.status === TimesheetStatus.Draft ||
          w.status === TimesheetStatus.Returned),
    ),
  ).length;
  return {
    logged,
    expected: shown.reduce((s, p) => s + p.expected, 0),
    billable,
    billableShare: logged > 0 ? Math.round((billable / logged) * 100) : 0,
    waiting,
    lateWeeks,
    latePeople: late.map((p) => p.name),
  };
}

export interface ReportCsvHeadings {
  code: string;
  name: string;
  department: string;
  week: string;
  status: string;
  project: string;
  projectName: string;
  client: string;
  billable: string;
  hours: string;
  yes: string;
  no: string;
}

/** One row per person, week and project or internal time, for finance or billing. */
export function reportCsv(
  lines: readonly ReportLine[],
  department: string | null,
  h: ReportCsvHeadings,
  statusLabel: (status: TimesheetStatus) => string,
): string {
  return toCsv([
    [
      h.code,
      h.name,
      h.department,
      h.week,
      h.status,
      h.project,
      h.projectName,
      h.client,
      h.billable,
      h.hours,
    ],
    ...lines
      .filter(inDepartment(department))
      .map((l) => [
        l.empCode,
        l.name,
        l.department,
        l.weekStart,
        statusLabel(l.status),
        l.code,
        l.rowName,
        l.client ?? '',
        l.billable ? h.yes : h.no,
        l.hours,
      ]),
  ]);
}
