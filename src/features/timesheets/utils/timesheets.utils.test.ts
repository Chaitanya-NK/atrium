import { describe, expect, it } from 'vitest';
import { DayKind, RowKind } from '../enums/timesheets.enums';
import {
  dayTotal,
  gridFromRows,
  invalidCells,
  isOpenDay,
  parseHours,
  rowTotal,
  shiftWeek,
  toEntries,
  weekSplit,
  weekStartOf,
  weekTotal,
} from './timesheets.utils';

const P = '00000000-0000-4000-8000-000000000001';
const B = '00000000-0000-4000-8000-000000000002';

describe('weeks', () => {
  it('finds the Monday of any day, and moves by whole weeks', () => {
    expect(weekStartOf('2026-12-25')).toBe('2026-12-21');
    expect(weekStartOf('2026-12-21')).toBe('2026-12-21');
    expect(weekStartOf('2026-12-27')).toBe('2026-12-21');
    expect(shiftWeek('2026-12-21', -1)).toBe('2026-12-14');
    expect(shiftWeek('2026-12-28', 1)).toBe('2027-01-04');
  });

  it("knows which days can't hold hours", () => {
    expect([DayKind.Work, DayKind.Weekend, DayKind.Holiday, DayKind.Leave].map(isOpenDay)).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });
});

describe('parseHours', () => {
  it('takes half hours up to a day', () => {
    expect(['', '8', '7.5', '7,5', ' 3 ', '24', '0.50'].map(parseHours)).toEqual([
      0, 8, 7.5, 7.5, 3, 24, 0.5,
    ]);
  });

  it('refuses anything else', () => {
    expect(['7.3', '25', '-1', 'abc', '1e1', '8h'].map(parseHours)).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
  });
});

describe('the grid', () => {
  const rows: { id: string; kind: RowKind; billable: boolean; hours: Record<string, number> }[] = [
    { id: P, kind: RowKind.Project, billable: true, hours: { '2026-12-21': 5, '2026-12-22': 6 } },
    { id: B, kind: RowKind.Bucket, billable: false, hours: { '2026-12-21': 0.5 } },
  ];

  it('adds up rows, days and the week, and splits it', () => {
    const grid = gridFromRows(rows);
    expect(grid[P]!['2026-12-21']).toBe('5');
    expect(rowTotal(grid, P)).toBe(11);
    expect(dayTotal(grid, '2026-12-21')).toBe(5.5);
    expect(weekTotal(grid)).toBe(11.5);
    expect(weekSplit(grid, rows)).toEqual({ billable: 11, projects: 11, internal: 0.5 });
  });

  it('turns cells into entries, skipping empty and bad ones, and lists the bad ones', () => {
    const grid = {
      [P]: { '2026-12-21': '5', '2026-12-22': '', '2026-12-23': '7.3' },
      [B]: { '2026-12-21': '1' },
    };
    expect(toEntries(grid, rows)).toEqual([
      { projectId: P, day: '2026-12-21', hours: 5 },
      { bucketId: B, day: '2026-12-21', hours: 1 },
    ]);
    expect(invalidCells(grid)).toEqual([`${P}:2026-12-23`]);
  });
});
