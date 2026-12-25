import { describe, expect, it } from 'vitest';
import { emailDay, emailDayLong } from './email-dates';

describe('email dates', () => {
  it('writes days the way the emails read', () => {
    expect(emailDay('2027-01-04')).toBe('Mon 4 Jan');
    expect(emailDayLong('2027-01-04')).toBe('Monday 4 January');
  });
});
