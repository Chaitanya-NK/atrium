import { describe, expect, it } from 'vitest';
import {
  groupSkillsByLevel,
  isProfileColumn,
  markdownSectionInput,
  parseSkillChange,
  toColumns,
  toSaveError,
} from './profile.utils';
import { ProfileSection } from '../enums/profile.enums';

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

describe('parseSkillChange', () => {
  it('splits on the last colon, so names may contain one', () => {
    expect(parseSkillChange('React:4')).toEqual({ name: 'React', level: 4 });
    expect(parseSkillChange('C++: the hard parts:2')).toEqual({
      name: 'C++: the hard parts',
      level: 2,
    });
  });
});

describe('groupSkillsByLevel', () => {
  it('orders levels strongest first and skips empty ones', () => {
    const groups = groupSkillsByLevel([
      { name: 'Python', level: 2 },
      { name: 'AWS', level: 4 },
    ]);
    expect(groups.map((g) => g.level)).toEqual([4, 2]);
  });
});

describe('isProfileColumn', () => {
  it('knows profile columns, and nothing else', () => {
    expect(isProfileColumn('github_url')).toBe(true);
    expect(isProfileColumn('salary')).toBe(false);
  });
});

describe('markdownSectionInput', () => {
  it('puts the text in the field that belongs to the section', () => {
    expect(markdownSectionInput(ProfileSection.Projects, 'Payments v2')).toEqual({
      section: 'projects',
      data: { projectsMd: 'Payments v2' },
    });
  });
});

describe('toSaveError', () => {
  it('keeps known rule codes and turns anything else into generic', () => {
    expect(toSaveError('invalid_link')).toBe('invalid_link');
    expect(toSaveError('something_new')).toBe('generic');
  });
});
