import { describe, expect, it } from 'vitest';
import { helpfulShare, readingMinutes } from './knowledge.utils';

describe('knowledge numbers', () => {
  it('rounds reading time and helpful share', () => {
    expect(readingMinutes(0)).toBe(1);
    expect(readingMinutes(450)).toBe(2);
    expect(helpfulShare(46, 48)).toBe(96);
    expect(helpfulShare(0, 0)).toBeNull();
  });
});
