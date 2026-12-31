import { describe, expect, it } from 'vitest';
import { buildIcs, escapeIcs, foldIcs } from './ics';

const event = {
  uid: 'abc@atrium',
  title: 'New year lunch, terrace',
  description: 'Food; fun',
  start: new Date('2027-01-08T07:30:00Z'),
  end: new Date('2027-01-08T09:30:00Z'),
  location: 'Terrace, Bengaluru office',
  url: null,
  organiser: 'Ananya Sharma',
  cancelled: false,
  updated: new Date('2026-12-29T10:00:00Z'),
};

describe('ics', () => {
  it('writes times in UTC and escapes text', () => {
    const ics = buildIcs(event);
    expect(ics).toContain('DTSTART:20270108T073000Z');
    expect(ics).toContain('SUMMARY:New year lunch\\, terrace');
    expect(ics).toContain('DESCRIPTION:Food\\; fun');
    expect(ics).toContain('STATUS:CONFIRMED');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('marks a cancelled event', () => {
    expect(buildIcs({ ...event, cancelled: true })).toContain('STATUS:CANCELLED');
  });

  it('folds long lines and escapes line breaks', () => {
    expect(escapeIcs('a\nb')).toBe('a\\nb');
    const folded = foldIcs(`DESCRIPTION:${'x'.repeat(100)}`);
    expect(folded.split('\r\n ').every((part) => part.length <= 75)).toBe(true);
  });
});
