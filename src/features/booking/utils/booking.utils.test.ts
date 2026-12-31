import { describe, expect, it } from 'vitest';
import {
  freeParts,
  isoWeekday,
  minutesToTime,
  overlapsAny,
  slotFrom,
  snapMinute,
  timeOptions,
  workdays,
} from './booking.utils';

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

describe('meeting-room times', () => {
  const day = [
    { from: 570, to: 630 },
    { from: 660, to: 720 },
  ];
  it('snaps to the step inside the day', () => {
    expect(snapMinute(607, 480, 1200, 15)).toBe(600);
    expect(snapMinute(400, 480, 1200, 15)).toBe(480);
    expect(snapMinute(1300, 480, 1200, 15)).toBe(1200);
  });
  it('finds overlaps but lets meetings touch', () => {
    expect(overlapsAny(630, 660, day)).toBe(false);
    expect(overlapsAny(615, 645, day)).toBe(true);
  });
  it('makes an hour from a click, cut short by the next meeting', () => {
    expect(slotFrom(630, day, 1200)).toEqual({ from: 630, to: 660 });
    expect(slotFrom(720, day, 1200)).toEqual({ from: 720, to: 780 });
    expect(slotFrom(1170, day, 1200)).toEqual({ from: 1170, to: 1200 });
    expect(slotFrom(600, day, 1200)).toBeNull();
  });
  it('lists times every step', () => {
    expect(timeOptions(480, 540, 15)).toEqual([480, 495, 510, 525, 540]);
  });
});
