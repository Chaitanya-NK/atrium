import { describe, expect, it } from 'vitest';
import { DayKind, FixStatus, WorkMode } from '../enums/attendance.enums';
import type { MonthDay } from '../schemas/attendance.schema';
import {
  clockTime,
  formatMinutes,
  minutesBetween,
  monthStats,
  monthWeeks,
} from './attendance.utils';

const day = (d: string, kind: DayKind, extra: Partial<MonthDay> = {}): MonthDay => ({
  day: d,
  kind,
  mode: null,
  clockIn: null,
  clockOut: null,
  minutes: null,
  label: null,
  fixStatus: null,
  ...extra,
});

describe('formatMinutes', () => {
  it('writes hours and minutes, dropping what is zero', () => {
    expect(formatMinutes(525)).toBe('8h 45m');
    expect(formatMinutes(482)).toBe('8h 02m');
    expect(formatMinutes(60)).toBe('1h');
    expect(formatMinutes(25)).toBe('25m');
  });
});

describe('minutesBetween', () => {
  it('counts whole minutes and never goes below zero', () => {
    expect(minutesBetween('2026-12-18T03:48:00Z', '2026-12-18T13:11:30Z')).toBe(563);
    expect(minutesBetween('2026-12-18T10:00:00Z', '2026-12-18T09:00:00Z')).toBe(0);
  });
});

describe('clockTime', () => {
  it('reads the moment on the given clock, 24-hour', () => {
    expect(clockTime('2026-12-18T03:48:00Z', 'Asia/Kolkata')).toBe('09:18');
    expect(clockTime('2026-12-18T13:11:00Z', 'Asia/Kolkata')).toBe('18:41');
  });
});

describe('monthWeeks', () => {
  // December 2026 starts on a Tuesday and has 31 days.
  const december = Array.from({ length: 31 }, (_, i) =>
    day(`2026-12-${String(i + 1).padStart(2, '0')}`, DayKind.Upcoming),
  );

  it('starts weeks on Monday and pads both ends to full weeks', () => {
    const weeks = monthWeeks(december);
    expect(weeks).toHaveLength(5);
    expect(weeks[0]![0]).toBeNull();
    expect(weeks[0]![1]?.day).toBe('2026-12-01');
    expect(weeks[4]![3]?.day).toBe('2026-12-31');
    expect(weeks[4]!.slice(4)).toEqual([null, null, null]);
  });

  it('needs no padding before a month that starts on Monday', () => {
    const february = [day('2027-02-01', DayKind.Upcoming)];
    expect(monthWeeks(february)[0]![0]?.day).toBe('2027-02-01');
    // Sunday first: Monday 1 Feb is the second cell.
    expect(monthWeeks(february, 0)[0]![1]?.day).toBe('2027-02-01');
  });
});

describe('monthStats', () => {
  it('counts worked days by mode, averages them, and finds days still to fix', () => {
    const stats = monthStats([
      day('2026-12-01', DayKind.Worked, { mode: WorkMode.Office, minutes: 540 }),
      day('2026-12-02', DayKind.Worked, { mode: WorkMode.Remote, minutes: 500 }),
      day('2026-12-03', DayKind.Missing, { mode: WorkMode.Office }),
      day('2026-12-04', DayKind.Missing, { mode: WorkMode.Office, fixStatus: FixStatus.Pending }),
      day('2026-12-05', DayKind.Weekend),
    ]);
    expect(stats).toEqual({ worked: 2, office: 1, remote: 1, averageMinutes: 520, toFix: 1 });
  });

  it('has no average without worked days', () => {
    expect(monthStats([day('2026-12-05', DayKind.Weekend)]).averageMinutes).toBeNull();
  });
});
