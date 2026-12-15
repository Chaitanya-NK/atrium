import { ProfileSection, ProfileTab, WeekDayStatus } from '../enums/profile.enums';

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
  overview: (id: string) => `/api/v1/people/${id}/overview`,
  moments: (id: string) => `/api/v1/people/${id}/moments`,
  photo: (id: string, version?: number) =>
    version === undefined
      ? `/api/v1/people/${id}/photo`
      : `/api/v1/people/${id}/photo?v=${version}`,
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
  overview: (id: string) => [...peopleKeys.all, 'overview', id] as const,
  moments: (id: string) => [...peopleKeys.all, 'moments', id] as const,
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
  askMeAbout: 8,
  askMeAboutTopic: 30,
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

// ---- Profile photo ----

/** Key prefix for photo uploads. profile_set_photo only accepts keys under it. */
export const PHOTO_STORAGE_PREFIX = 'avatars';

/** The cropper exports a small square, so 2 MB is generous. */
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

/** Width and height (px) of the square the cropper exports. */
export const PHOTO_OUTPUT_SIZE = 512;

export const PHOTO_EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;
export type PhotoType = keyof typeof PHOTO_EXTENSIONS;
export const PHOTO_TYPES = Object.keys(PHOTO_EXTENSIONS) as [PhotoType, ...PhotoType[]];

/** How long a browser may reuse a /photo redirect. Must stay below PRESIGNED_GET_TTL_SECONDS. */
export const PHOTO_REDIRECT_MAX_AGE_SECONDS = 300;

export const ASK_ME_ABOUT_RULES = [
  'invalid_topics',
  'too_many_topics',
  'topic_too_long',
  'duplicate_topic',
] as const;

export const PHOTO_UPLOAD_RULES = ['too_many_pending'] as const;

export const PHOTO_RULES = ['invalid_upload', 'not_a_photo'] as const;

/** The cropper always exports this, whatever was picked: small, and every browser can encode it. */
export const PHOTO_EXPORT_TYPE = 'image/jpeg' satisfies PhotoType;
export const PHOTO_EXPORT_QUALITY = 0.9;
export const PHOTO_FILE_NAME = 'photo.jpg';

/** Everything the photo dialog may have to explain. */
export const PHOTO_ERRORS = [
  ...PHOTO_UPLOAD_RULES,
  ...PHOTO_RULES,
  'upload_failed',
  'generic',
] as const;
export type PhotoError = (typeof PHOTO_ERRORS)[number];

// ---- Profile page layout ----

/** The profile's content column. The cover's links use it too, so their edges line up. */
export const PROFILE_CONTAINER_CLASS = 'mx-auto w-full max-w-[1200px] px-7';

/**
 * Kinetic's TabsTrigger draws a square focus ring, which shows as a box on click. Focus always
 * sits on the selected tab here, and its lime underline already marks it, so the ring goes.
 */
export const PROFILE_TAB_CLASS = 'focus-visible:ring-0';

/** ?tab= on a profile URL. Overview is the default and leaves the URL clean. */
export const PROFILE_TAB_PARAM = 'tab';
export const PROFILE_TABS = [
  ProfileTab.Overview,
  ProfileTab.About,
  ProfileTab.Skills,
  ProfileTab.Activity,
] as const;

/** Moments per page on the Activity tab. */
export const PROFILE_MOMENTS_PAGE_SIZE = 12;

/** Skills shown on the Overview tab; the rest are one click away on the Skills tab. */
export const TOP_SKILLS_SHOWN = 3;

/** The dot on the big avatar, by today's status. Values are Kinetic Avatar statuses. */
export const TODAY_AVATAR_STATUS = {
  [WeekDayStatus.Working]: 'online',
  [WeekDayStatus.Leave]: 'away',
  [WeekDayStatus.Holiday]: 'offline',
} as const satisfies Record<WeekDayStatus, 'online' | 'away' | 'busy' | 'offline'>;

/** Colours for a day's status: the pill next to the name, and the This week tiles. */
export const WEEK_STATUS_CLASS = {
  [WeekDayStatus.Working]: 'bg-success-soft text-success',
  [WeekDayStatus.Leave]: 'bg-warning-soft text-warning',
  [WeekDayStatus.Holiday]: 'bg-info-soft text-info',
} as const satisfies Record<WeekDayStatus, string>;

/** Report avatars in the org snippet before "+N". */
export const ORG_REPORTS_SHOWN = 4;
