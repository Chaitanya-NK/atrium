import { describe, expect, it } from 'vitest';
import { toColumns } from './profile.utils';

describe('toColumns', () => {
  it('renames app fields to database columns', () => {
    expect(toColumns({ linkedinUrl: 'https://linkedin.com/in/x', sharePhone: true })).toEqual({
      linkedin_url: 'https://linkedin.com/in/x',
      share_phone: true,
    });
  });

  it('refuses a field it does not know', () => {
    expect(() => toColumns({ salary: 1 })).toThrow('Unknown profile field');
  });
});
