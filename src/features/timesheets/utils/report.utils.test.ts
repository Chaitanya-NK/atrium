import { describe, expect, it } from 'vitest';
import { HoursRange, RowKind, TimesheetStatus } from '../enums/timesheets.enums';
import type { ReportLine, ReportPerson } from '../schemas/timesheets.schema';
import {
  hoursRange,
  projectHoursCsv,
  reportByPerson,
  reportByProject,
  reportCsv,
  reportTotals,
  shiftAnchor,
} from './report.utils';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const line = (
  who: number,
  dept: string,
  code: string,
  hours: number,
  extra: Partial<ReportLine> = {},
): ReportLine => ({
  employeeId: id(who),
  empCode: `LUM${who}`,
  name: `Person ${who}`,
  department: dept,
  weekStart: '2026-12-07',
  status: TimesheetStatus.Approved,
  rowKind: code === 'MTG' ? RowKind.Bucket : RowKind.Project,
  rowId: id(100 + code.charCodeAt(0)),
  code,
  rowName: code,
  client: code === 'NVA' ? 'Brightwave' : null,
  billable: code === 'NVA',
  hours,
  ...extra,
});

const person = (who: number, dept: string, statuses: (TimesheetStatus | null)[]): ReportPerson => ({
  id: id(who),
  empCode: `LUM${who}`,
  name: `Person ${who}`,
  title: 'Engineer',
  department: dept,
  expected: 40 * statuses.length,
  weeks: statuses.map((status, i) => ({
    weekStart: ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'][i]!,
    status,
    timesheetId: status ? id(500 + who * 10 + i) : null,
  })),
});

describe('project hours ranges', () => {
  it('covers a week, a month, or the start to today, and moves', () => {
    expect(hoursRange(HoursRange.Week, '2026-12-25', '2026-10-01', '2026-12-25')).toEqual({
      from: '2026-12-21',
      to: '2026-12-27',
    });
    expect(hoursRange(HoursRange.Month, '2026-12-25', '2026-10-01', '2026-12-25')).toMatchObject({
      from: '2026-12-01',
      to: '2026-12-31',
    });
    expect(hoursRange(HoursRange.All, '2026-12-25', '2026-10-01', '2026-12-25')).toEqual({
      from: '2026-10-01',
      to: '2026-12-25',
    });
    expect(shiftAnchor(HoursRange.Week, '2026-12-25', -1)).toBe('2026-12-14');
    expect(shiftAnchor(HoursRange.Month, '2026-12-25', 1)).toBe('2027-01-01');
  });

  it('writes the hours as CSV', () => {
    const csv = projectHoursCsv(
      [
        {
          id: id(1),
          name: '=Neha',
          title: 'x',
          photoVersion: null,
          role: 'Lead',
          allocation: 40,
          planned: 64,
          logged: 52,
          waiting: 0,
        },
      ],
      {
        name: 'Name',
        role: 'Role',
        share: 'Share',
        planned: 'Planned',
        logged: 'Logged',
        waiting: 'Waiting',
      },
    );
    expect(csv).toBe("Name,Role,Share,Planned,Logged,Waiting\r\n'=Neha,Lead,40,64,52,0\r\n");
  });
});

describe('the report', () => {
  const lines = [
    line(1, 'Engineering', 'NVA', 30),
    line(1, 'Engineering', 'MTG', 10),
    line(2, 'Engineering', 'NVA', 20),
    line(3, 'Design', 'WEB', 40),
  ];
  const people = [
    person(1, 'Engineering', [
      TimesheetStatus.Approved,
      TimesheetStatus.Approved,
      TimesheetStatus.Submitted,
      TimesheetStatus.Draft,
    ]),
    person(2, 'Engineering', [TimesheetStatus.Approved, null, null, null]),
    person(3, 'Design', [
      TimesheetStatus.Approved,
      TimesheetStatus.Approved,
      TimesheetStatus.Approved,
      null,
    ]),
  ];

  it('adds up by project, projects first, with how many people', () => {
    expect(reportByProject(lines, null).map((r) => [r.code, r.hours, r.people])).toEqual([
      ['NVA', 50, 2],
      ['WEB', 40, 1],
      ['MTG', 10, 1],
    ]);
    expect(reportByProject(lines, 'Design').map((r) => r.code)).toEqual(['WEB']);
  });

  it('adds up by person, with billable and internal hours', () => {
    const rows = reportByPerson(people, lines, 'Engineering');
    expect(rows.map((r) => [r.person.name, r.logged, r.billable, r.internal])).toEqual([
      ['Person 1', 40, 30, 10],
      ['Person 2', 20, 20, 0],
    ]);
  });

  it("counts waiting and late weeks; this week isn't late yet", () => {
    const t = reportTotals(people, lines, null, '2026-12-21');
    expect(t).toMatchObject({
      logged: 100,
      billable: 50,
      billableShare: 50,
      waiting: 1,
      lateWeeks: 2,
    });
    expect(t.latePeople).toEqual(['Person 2']);
  });

  it('writes one CSV line per person, week and row', () => {
    const csv = reportCsv(
      lines.slice(0, 1),
      null,
      {
        code: 'ID',
        name: 'Name',
        department: 'Dept',
        week: 'Week',
        status: 'Status',
        project: 'Code',
        projectName: 'Project',
        client: 'Client',
        billable: 'Billable',
        hours: 'Hours',
        yes: 'Yes',
        no: 'No',
      },
      (s) => s,
    );
    expect(csv.split('\r\n')[1]).toBe(
      'LUM1,Person 1,Engineering,2026-12-07,approved,NVA,NVA,Brightwave,Yes,30',
    );
  });
});
