export const PEOPLE_PAGE_SIZE = 24;
export const PEOPLE_SEARCH_MAX_LENGTH = 100;
export const PEOPLE_SKELETON_COUNT = 6;

export const PEOPLE_ENDPOINTS = {
  directory: '/api/v1/people',
  profile: (id: string) => `/api/v1/people/${id}`,
  options: '/api/v1/people/options',
  mine: '/api/v1/people/me',
  about: (id: string) => `/api/v1/people/${id}/about`,
} as const;

export const peopleKeys = {
  all: ['people'] as const,
  directory: (search: string, page: number) =>
    [...peopleKeys.all, 'directory', search, page] as const,
  profile: (id: string) => [...peopleKeys.all, 'profile', id] as const,
  options: () => [...peopleKeys.all, 'options'] as const,
  mine: () => [...peopleKeys.all, 'mine'] as const,
  abouts: () => [...peopleKeys.all, 'about'] as const,
  about: (id: string) => [...peopleKeys.abouts(), id] as const,
};

export const PROFILE_LIMITS = { pronouns: 30, bio: 500, url: 200 } as const;
/** Same shape as the profile_phone_format check in SQL. */
export const PHONE_PATTERN = /^\+?[0-9 ()-]{7,20}$/;
export const PRONOUN_SUGGESTIONS = ['she/her', 'he/him', 'they/them'] as const;

/** Allowed hosts per link, matching the SQL checks. The website accepts any https host. */
export const LINK_HOSTS = {
  linkedin: ['linkedin.com'],
  github: ['github.com'],
  x: ['x.com', 'twitter.com'],
} as const;

export const PROFILE_UPDATE_RULES = ['invalid_phone', 'invalid_link', 'too_long'] as const;
