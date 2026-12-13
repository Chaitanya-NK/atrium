import { describe, expect, it } from 'vitest';
import { parseDateOnly } from './date.utils';

describe('parseDateOnly', () => {
  it('keeps the calendar day in UTC', () => {
    const date = parseDateOnly('2021-02-10');
    expect(date.getUTCFullYear()).toBe(2021);
    expect(date.getUTCMonth()).toBe(1); // months start at 0, so 1 = February
    expect(date.getUTCDate()).toBe(10);
  });
});
