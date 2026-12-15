import { ProfileSection } from '../enums/profile.enums';

export const PEOPLE_PAGE_SIZE = 24;
export const PEOPLE_SEARCH_MAX_LENGTH = 100;
export const PEOPLE_SKELETON_COUNT = 6;

export const PEOPLE_ENDPOINTS = {
  directory: '/api/v1/people',
  profile: (id: string) => `/api/v1/people/${id}`,
  options: '/api/v1/people/options',
  mine: '/api/v1/people/me',
  details: (id: string) => `/api/v1/people/${id}/details`,
  history: (id: string) => `/api/v1/people/${id}/history`,
  skills: '/api/v1/people/skills',
} as const;

export const peopleKeys = {
  all: ['people'] as const,
  directory: (search: string, page: number) =>
    [...peopleKeys.all, 'directory', search, page] as const,
  profile: (id: string) => [...peopleKeys.all, 'profile', id] as const,
  options: () => [...peopleKeys.all, 'options'] as const,
  mine: () => [...peopleKeys.all, 'mine'] as const,
  details: (id: string) => [...peopleKeys.all, 'details', id] as const,
  history: (id: string) => [...peopleKeys.all, 'history', id] as const,
  skillSearch: (q: string) => [...peopleKeys.all, 'skills', q] as const,
};

/** Same shape as the profile_phone_format check in SQL. */
export const PHONE_PATTERN = /^\+?[0-9 ()-]{7,20}$/;
export const PRONOUN_SUGGESTIONS = ['she/her', 'he/him', 'they/them'] as const;

/** Allowed hosts per link, matching the SQL checks. The website accepts any https host. */
export const LINK_HOSTS = {
  linkedin: ['linkedin.com'],
  github: ['github.com'],
  x: ['x.com', 'twitter.com'],
} as const;

/** Must match the check constraints in SQL. */
export const PROFILE_LIMITS = {
  preferredName: 40,
  pronouns: 30,
  bio: 160,
  homeCity: 60,
  desk: 40,
  chatHandle: 60,
  url: 200,
  aboutMd: 5000,
  responsibilitiesMd: 3000,
  projectsMd: 3000,
  skills: 40,
  skillName: 40,
} as const;

/** Skill levels, strongest first: the order the Skills card groups them in. */
export const SKILL_LEVELS = [4, 3, 2, 1] as const;

export const PROFILE_SECTION_RULES = [
  'invalid_section',
  'unknown_field',
  'invalid_phone',
  'invalid_link',
  'chat_incomplete',
  'invalid_chat_app',
  'too_long',
] as const;

export const SKILLS_RULES = ['invalid_skill', 'too_many_skills', 'duplicate_skill'] as const;

/** A newly added skill starts at "Working". */
export const DEFAULT_SKILL_LEVEL = 2;

export const MARKDOWN_LIMITS = {
  [ProfileSection.About]: PROFILE_LIMITS.aboutMd,
  [ProfileSection.Responsibilities]: PROFILE_LIMITS.responsibilitiesMd,
  [ProfileSection.Projects]: PROFILE_LIMITS.projectsMd,
} as const;

/** How many skill suggestions to show under the search box. */
export const SKILL_SUGGESTIONS_SHOWN = 8;
