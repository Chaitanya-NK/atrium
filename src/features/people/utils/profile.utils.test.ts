import { describe, expect, it } from 'vitest';
import {
  groupSkillsByLevel,
  isProfileColumn,
  markdownSectionInput,
  parseProfileTab,
  parseSkillChange,
  toColumns,
  toSaveError,
  todayStatus,
} from './profile.utils';
import { ProfileSection, ProfileTab, WeekDayStatus } from '../enums/profile.enums';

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
    expect(markdownSectionInput(ProfileSection.Responsibilities, 'Hiring')).toEqual({
      section: 'responsibilities',
      data: { responsibilitiesMd: 'Hiring' },
    });
  });
});

describe('toSaveError', () => {
  it('keeps known rule codes and turns anything else into generic', () => {
    expect(toSaveError('invalid_link')).toBe('invalid_link');
    expect(toSaveError('something_new')).toBe('generic');
  });
});

describe('parseProfileTab', () => {
  it('keeps a known tab', () => {
    expect(parseProfileTab('skills')).toBe(ProfileTab.Skills);
  });

  it('falls back to Overview for anything else', () => {
    expect(parseProfileTab(null)).toBe(ProfileTab.Overview);
    expect(parseProfileTab('settings')).toBe(ProfileTab.Overview);
  });
});

describe('todayStatus', () => {
  const week = [
    { date: '2026-12-14', status: WeekDayStatus.Working, label: null },
    { date: '2026-12-15', status: WeekDayStatus.Leave, label: null },
  ];

  it("picks today in the office's time zone, not the browser's", () => {
    // 20:00 UTC on the 14th is already 01:30 on the 15th in India.
    const now = new Date('2026-12-14T20:00:00Z');
    expect(todayStatus(week, 'Asia/Kolkata', now)?.status).toBe(WeekDayStatus.Leave);
    expect(todayStatus(week, 'UTC', now)?.status).toBe(WeekDayStatus.Working);
  });

  it('is null when today is not in the week (a weekend)', () => {
    expect(todayStatus(week, 'UTC', new Date('2026-12-19T10:00:00Z'))).toBeNull();
  });
});
