import { describe, expect, it } from 'vitest';
import { currentYearIn, fromDateOnly, parseDateOnly, toDateOnly, todayIn } from './date.utils';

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
