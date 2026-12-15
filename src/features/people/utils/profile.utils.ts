import { SKILL_LEVELS } from '../constants/people.constants';
import type { Skill } from '../schemas/people.schema';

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
