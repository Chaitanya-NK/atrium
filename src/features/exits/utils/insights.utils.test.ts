import { describe, expect, it } from 'vitest';
import { leaveRate, ratingShare, ratingTone } from './insights.utils';

describe('insights utils', () => {
  it('counts leavers against everyone who was here', () => {
    expect(leaveRate(5, 5)).toBe(0.5);
    expect(leaveRate(0, 0)).toBe(0);
  });
  it('maps ratings to bars and tones', () => {
    expect(ratingShare(4)).toBe(0.8);
    expect(ratingShare(null)).toBe(0);
    expect(ratingTone(2.8)).toBe('danger');
    expect(ratingTone(3.2)).toBe('warning');
    expect(ratingTone(4.1)).toBe('success');
    expect(ratingTone(null)).toBe('muted');
  });
});
