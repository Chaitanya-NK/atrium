import { describe, expect, it } from 'vitest';
import { localeFor, weekdayOrder } from './preferences.utils';

describe('localeFor', () => {
  it('writes the clock and week start as extensions', () => {
    expect(localeFor('en-IN', { clock24h: true, weekStart: 0 })).toBe('en-IN-u-fw-sun-hc-h23');
    expect(localeFor('en-IN', { clock24h: false, weekStart: 1 })).toBe('en-IN-u-fw-mon-hc-h12');
  });

  it('is read by Intl', () => {
    const at = new Date(Date.UTC(2026, 11, 29, 9, 5));
    const time = (clock24h: boolean) =>
      new Intl.DateTimeFormat(localeFor('en-IN', { clock24h, weekStart: 1 }), {
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
      }).format(at);
    expect(time(true)).toBe('14:35');
    expect(time(false).toLowerCase()).toContain('pm');
  });
});

describe('weekdayOrder', () => {
  it('moves Sunday to the front for a Sunday start', () => {
    const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
    expect(weekdayOrder(days, 1)).toEqual(days);
    expect(weekdayOrder(days, 0)).toEqual(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']);
  });
});
