import { describe, expect, it } from 'vitest';
import type { ReportRow } from '../schemas/attendance.schema';
import { averageMinutes, reportCsv, reportTotals, type CsvHeadings } from './report.utils';

const row = (over: Partial<ReportRow>): ReportRow => ({
  id: '00000000-0000-4000-8000-000000000001',
  empCode: 'LUM001',
  name: 'Meera Iyer',
  department: 'Leadership',
  workingDays: 21,
  worked: 19,
  office: 15,
  remote: 4,
  leave: 2,
  absent: 0,
  missing: 1,
  totalMinutes: 18 * 520,
  ...over,
});

describe('reportTotals', () => {
  it('leaves leave out of attendance and counts remote out of days worked', () => {
    const totals = reportTotals([
      row({}),
      row({ worked: 18, remote: 18, office: 0, leave: 0, absent: 3, missing: 0 }),
    ]);
    // worked 37 of (19 + 21) expected days; remote 22 of 37.
    expect(totals).toEqual({ people: 2, attendancePercent: 93, remotePercent: 59, missing: 1 });
  });

  it('has no percentages without days to count', () => {
    expect(reportTotals([])).toEqual({
      people: 0,
      attendancePercent: null,
      remotePercent: null,
      missing: 0,
    });
  });
});

describe('averageMinutes', () => {
  it('averages over days with a clock-out only', () => {
    expect(averageMinutes(row({}))).toBe(520);
    expect(averageMinutes(row({ worked: 1, missing: 1, totalMinutes: 0 }))).toBeNull();
  });
});

describe('reportCsv', () => {
  const headings: CsvHeadings = {
    code: 'Code',
    name: 'Name',
    department: 'Department',
    workingDays: 'Working days',
    worked: 'Worked',
    office: 'Office',
    remote: 'Remote',
    leave: 'Leave',
    absent: 'Absent',
    missing: 'No clock-out',
    average: 'Average day',
  };

  it('writes a heading row and one row per person, CRLF line ends', () => {
    const csv = reportCsv([row({})], headings);
    expect(csv).toBe(
      'Code,Name,Department,Working days,Worked,Office,Remote,Leave,Absent,No clock-out,Average day\r\n' +
        'LUM001,Meera Iyer,Leadership,21,19,15,4,2,0,1,8h 40m\r\n',
    );
  });

  it('quotes commas and quotes, and keeps a formula from running', () => {
    const csv = reportCsv([row({ name: 'Rao, "AR"', department: '=HYPERLINK("x")' })], headings);
    const line = csv.split('\r\n')[1]!;
    expect(line).toContain('"Rao, ""AR"""');
    expect(line).toContain(`"'=HYPERLINK(""x"")"`);
  });
});
