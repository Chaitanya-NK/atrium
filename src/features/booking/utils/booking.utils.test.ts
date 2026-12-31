import { describe, expect, it } from 'vitest';
import { freeParts, isoWeekday, minutesToTime, workdays } from './booking.utils';

describe('booking dates and halves', () => {
  it('works out weekdays and what is left of a desk', () => {
    expect(isoWeekday('2027-01-04')).toBe(1);
    expect(isoWeekday('2027-01-03')).toBe(7);
    expect(workdays('2027-01-01', 3)).toEqual(['2027-01-01', '2027-01-04', '2027-01-05']);
    expect(freeParts([])).toEqual(['day', 'am', 'pm']);
    expect(freeParts([{ part: 'am' }])).toEqual(['pm']);
    expect(freeParts([{ part: 'am' }, { part: 'pm' }])).toEqual([]);
    expect(minutesToTime(870)).toBe('14:30');
  });
});
