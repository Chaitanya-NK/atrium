export const PEOPLE_PAGE_SIZE = 24;
export const PEOPLE_SEARCH_MAX_LENGTH = 100;
export const PEOPLE_SKELETON_COUNT = 6;

export const PEOPLE_ENDPOINTS = {
  directory: '/api/v1/people',
} as const;

export const peopleKeys = {
  all: ['people'] as const,
  directory: (search: string, page: number) =>
    [...peopleKeys.all, 'directory', search, page] as const,
};
