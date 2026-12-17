import { describe, expect, it } from 'vitest';
import {
  addDaysToDateOnly,
  formatDateOnlyLong,
  monthRange,
  shiftMonth,
  formatDateTimeLong,
  currentYearIn,
  fromDateOnly,
  fullYearsBetween,
  parseMonthDay,
  localDateFromDateOnly,
  parseDateOnly,
  toDateOnly,
  todayIn,
} from './date.utils';

describe('parseDateOnly', () => {
  it('keeps the calendar day in UTC', () => {
    const date = parseDateOnly('2021-02-10');
    expect(date.getUTCFullYear()).toBe(2021);
    expect(date.getUTCMonth()).toBe(1); // months start at 0, so 1 = February
    expect(date.getUTCDate()).toBe(10);
  });
});

describe('todayIn', () => {
  // 31 Dec 2026, 20:00 UTC is already 1 Jan 2027, 01:30 in India.
  const newYearsEveUtc = new Date('2026-12-31T20:00:00Z');

  it('uses the given time zone, not the server one', () => {
    expect(todayIn('Asia/Kolkata', newYearsEveUtc)).toBe('2027-01-01');
    expect(todayIn('UTC', newYearsEveUtc)).toBe('2026-12-31');
  });

  it('gives the year in that time zone', () => {
    expect(currentYearIn('Asia/Kolkata', newYearsEveUtc)).toBe(2027);
  });
});

describe('toDateOnly / fromDateOnly', () => {
  it('round-trips a calendar date', () => {
    expect(toDateOnly(fromDateOnly('2027-01-25'))).toBe('2027-01-25');
  });
});

describe('localDateFromDateOnly', () => {
  it('keeps the calendar day in local time', () => {
    const d = localDateFromDateOnly('2026-12-25');
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 25]);
  });
});

describe('addDaysToDateOnly', () => {
  it('crosses month and year boundaries', () => {
    expect(addDaysToDateOnly('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToDateOnly('2028-02-28', 1)).toBe('2028-02-29');
  });
});

describe('fullYearsBetween', () => {
  it('counts a year only once the anniversary has passed', () => {
    expect(fullYearsBetween('2021-02-08', '2026-02-07')).toBe(4);
    expect(fullYearsBetween('2021-02-08', '2026-02-08')).toBe(5);
    expect(fullYearsBetween('2021-02-08', '2026-12-15')).toBe(5);
  });

  it('is 0 in the first year', () => {
    expect(fullYearsBetween('2026-06-01', '2026-12-15')).toBe(0);
  });
});

describe('parseMonthDay', () => {
  it('reads month and day, in UTC', () => {
    expect(parseMonthDay('06-18').toISOString()).toBe('2000-06-18T00:00:00.000Z');
  });

  it('keeps 29 February (2000 was a leap year)', () => {
    expect(parseMonthDay('02-29').toISOString()).toBe('2000-02-29T00:00:00.000Z');
  });
});

describe('formatDateTimeLong', () => {
  it('shows the moment in the given time zone, with its name', () => {
    expect(formatDateTimeLong(new Date('2026-12-15T10:59:00Z'), 'Asia/Kolkata')).toBe(
      '15 Dec 2026, 4:29 pm IST',
    );
  });
});

describe('formatDateOnlyLong', () => {
  it('shows the day itself, never shifted by a time zone', () => {
    expect(formatDateOnlyLong('2027-01-05')).toBe('Tue, 5 Jan 2027');
  });
});

describe('monthRange', () => {
  it('knows how long each month is, leap years too', () => {
    expect(monthRange('2026-12')).toEqual({ from: '2026-12-01', to: '2026-12-31', days: 31 });
    expect(monthRange('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29', days: 29 });
  });
});

describe('shiftMonth', () => {
  it('moves across year ends both ways', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
  });
});
