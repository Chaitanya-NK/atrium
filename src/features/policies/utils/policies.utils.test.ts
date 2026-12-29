import { describe, expect, it } from 'vitest';
import { PolicyCategory, PolicyState } from '../enums/policies.enums';
import type { PolicySummary } from '../schemas/policies.schema';
import { percent, sortPolicies } from './policies.utils';

const base: PolicySummary = {
  id: '00000000-0000-4000-8000-000000000000',
  title: 'A',
  category: PolicyCategory.People,
  needsAck: true,
  version: 1,
  versionId: '00000000-0000-4000-8000-000000000001',
  publishedAt: '2026-12-01T00:00:00.000Z',
  confirmBy: null,
  state: PolicyState.Done,
  ackedAt: null,
  newVersion: false,
  retired: false,
};

describe('sortPolicies', () => {
  it('puts due first, soonest date first, then by title with retired last', () => {
    const list = [
      { ...base, title: 'Zeta' },
      { ...base, title: 'Old', retired: true },
      { ...base, title: 'Later', state: PolicyState.Due, confirmBy: '2027-01-20' },
      { ...base, title: 'Undated', state: PolicyState.Due },
      { ...base, title: 'Soon', state: PolicyState.Due, confirmBy: '2027-01-05' },
      { ...base, title: 'Alpha', state: PolicyState.Reference },
    ];
    expect(sortPolicies(list).map((p) => p.title)).toEqual([
      'Soon',
      'Later',
      'Undated',
      'Alpha',
      'Zeta',
      'Old',
    ]);
  });
});

describe('percent', () => {
  it('rounds and copes with nobody', () => {
    expect(percent(31, 48)).toBe(65);
    expect(percent(0, 0)).toBe(0);
  });
});
