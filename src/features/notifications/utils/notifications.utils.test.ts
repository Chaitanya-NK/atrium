import { describe, expect, it } from 'vitest';
import { bellChange, groupByDay } from './notifications.utils';

const a = { id: 'a', read: false, needsAction: false };
const b = { id: 'b', read: false, needsAction: true };
const c = { id: 'c', read: true, needsAction: false };

describe('bellChange', () => {
  it('reads one', () => {
    expect(bellChange([a, b, c], [{ ...a, read: true }, b, c])).toEqual({
      read: ['a'],
      dismissed: [],
      kept: [],
    });
  });

  it('reads all with null', () => {
    const all = [a, b, c].map((n) => ({ ...n, read: true }));
    expect(bellChange([a, b, c], all).read).toBeNull();
  });

  it('keeps what still needs you when dismissed', () => {
    expect(bellChange([a, b, c], [c])).toEqual({ read: [], dismissed: ['a'], kept: ['b'] });
  });
});

describe('groupByDay', () => {
  it('groups runs of the same day', () => {
    const g = groupByDay(['1a', '1b', '2a'], (s) => s[0] ?? '');
    expect(g).toEqual([
      { day: '1', items: ['1a', '1b'] },
      { day: '2', items: ['2a'] },
    ]);
  });
});
