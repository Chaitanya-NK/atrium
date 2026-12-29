import { describe, expect, it } from 'vitest';
import { decodeGroups, encodeGroups, firstLine } from './announcements.utils';

const id = '0b6f0b8e-2b8a-4c5e-9a43-1f0e8d1c2b3a';

describe('groups in a URL', () => {
  it('goes there and back', () => {
    const groups = [{ kind: 'team' as const, id }];
    expect(decodeGroups(encodeGroups(groups))).toEqual(groups);
  });

  it('drops anything it does not understand', () => {
    expect(decodeGroups(`team:${id},office:${id},team:nope`)).toEqual([{ kind: 'team', id }]);
    expect(decodeGroups(undefined)).toEqual([]);
  });
});

describe('firstLine', () => {
  it('skips blank lines', () => {
    expect(firstLine('\n  From 1 January:\n• more')).toBe('From 1 January:');
  });
});
