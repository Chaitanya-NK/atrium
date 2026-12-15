import { z } from 'zod';
import {
  ASK_ME_ABOUT_RULES,
  PROFILE_SECTION_RULES,
  PROFILE_TABS,
  SKILL_LEVELS,
  SKILLS_RULES,
} from '../constants/people.constants';
import { todayIn } from '@/shared/utils/date.utils';
import { ProfileSection, ProfileTab } from '../enums/profile.enums';
import type {
  ContactInput,
  IntroInput,
  LinksInput,
  ProfileDetails,
  SectionInput,
  Skill,
  WeekDay,
} from '../schemas/people.schema';

/** Is this database column one we know a label for? (History gives plain strings.) */
export const isProfileColumn = (value: string): value is ProfileColumn => COLUMNS.has(value);

/** "React:4" (from the skills audit) → { name: "React", level: 4 }. */
export function parseSkillChange(entry: string): { name: string; level: number } {
  const at = entry.lastIndexOf(':');
  return at < 0
    ? { name: entry, level: 0 }
    : { name: entry.slice(0, at), level: Number(entry.slice(at + 1)) };
}

/** Skills grouped strongest first, leaving out empty levels. */
export function groupSkillsByLevel(skills: Skill[]) {
  return SKILL_LEVELS.map((level) => ({
    level,
    skills: skills.filter((s) => s.level === level),
  })).filter((group) => group.skills.length > 0);
}

/** App field name → employee_profiles column. One table, used by every section save. */
export const FIELD_COLUMNS = {
  preferredName: 'preferred_name',
  pronouns: 'pronouns',
  bio: 'bio',
  phone: 'phone',
  sharePhone: 'share_phone',
  chatApp: 'chat_app',
  chatHandle: 'chat_handle',
  meetingUrl: 'meeting_url',
  homeCity: 'home_city',
  desk: 'desk',
  linkedinUrl: 'linkedin_url',
  githubUrl: 'github_url',
  xUrl: 'x_url',
  websiteUrl: 'website_url',
  aboutMd: 'about_md',
  responsibilitiesMd: 'responsibilities_md',
  projectsMd: 'projects_md',
  askMeAbout: 'ask_me_about',
} as const;

export type ProfileColumn = (typeof FIELD_COLUMNS)[FieldName];
const COLUMNS = new Set<string>(Object.values(FIELD_COLUMNS));

type FieldName = keyof typeof FIELD_COLUMNS;

const isField = (key: string): key is FieldName => key in FIELD_COLUMNS;

/** { linkedinUrl: '…' } → { linkedin_url: '…' }, for the jsonb argument. */
export function toColumns(data: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => {
      if (!isField(key)) throw new Error(`Unknown profile field: ${key}`);
      return [FIELD_COLUMNS[key], value];
    }),
  );
}

export type MarkdownSectionKey =
  ProfileSection.About | ProfileSection.Responsibilities | ProfileSection.Projects;

/** Builds the action input for a Markdown card. Each section has its own field name. */
export function markdownSectionInput(section: MarkdownSectionKey, value: string): SectionInput {
  switch (section) {
    case ProfileSection.About:
      return { section, data: { aboutMd: value } };
    case ProfileSection.Responsibilities:
      return { section, data: { responsibilitiesMd: value } };
    case ProfileSection.Projects:
      return { section, data: { projectsMd: value } };
  }
}

const orEmpty = (value: string | null): string => value ?? '';

/** Saved profile → form values. Missing values become '' because forms edit strings. */
export const toIntroForm = (d: ProfileDetails): IntroInput => ({
  preferredName: orEmpty(d.preferredName),
  pronouns: orEmpty(d.pronouns),
  bio: orEmpty(d.bio),
});

export const toContactForm = (d: ProfileDetails): ContactInput => ({
  phone: orEmpty(d.phone),
  sharePhone: d.sharePhone ?? false,
  chatApp: d.chatApp ?? '',
  chatHandle: orEmpty(d.chatHandle),
  meetingUrl: orEmpty(d.meetingUrl),
  homeCity: orEmpty(d.homeCity),
  desk: orEmpty(d.desk),
});

export const toLinksForm = (d: ProfileDetails): LinksInput => ({
  linkedinUrl: orEmpty(d.links.linkedin),
  githubUrl: orEmpty(d.links.github),
  xUrl: orEmpty(d.links.x),
  websiteUrl: orEmpty(d.links.website),
});

const SAVE_RULES = [...PROFILE_SECTION_RULES, ...SKILLS_RULES, ...ASK_ME_ABOUT_RULES] as const;
export type SaveError = (typeof SAVE_RULES)[number] | 'generic';

/** An action's error code → a message key we have. Anything unexpected is "generic". */
export const toSaveError = (code: string): SaveError =>
  SAVE_RULES.find((rule) => rule === code) ?? 'generic';

const ProfileTabSchema = z.enum(PROFILE_TABS).catch(ProfileTab.Overview);

/** Whatever ?tab= holds → a tab we have. Unknown or missing → Overview. */
export const parseProfileTab = (value: unknown): ProfileTab => ProfileTabSchema.parse(value);

/** Today's entry in the "This week" strip, in the person's office time zone. null at weekends. */
export function todayStatus(week: WeekDay[], timeZone: string, now = new Date()): WeekDay | null {
  const today = todayIn(timeZone, now);
  return week.find((day) => day.date === today) ?? null;
}
