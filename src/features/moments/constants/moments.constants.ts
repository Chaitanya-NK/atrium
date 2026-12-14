/** Must match the check constraint and moment_create in SQL. */
export const MOMENT_MAX_LENGTH = 2000;
export const MOMENT_PAGE_SIZE = 10;

export const MOMENT_CREATE_RULES = ['empty_body', 'too_long'] as const;
export const MOMENT_LIKE_RULES = ['not_found'] as const;
export const MOMENT_DELETE_RULES = ['not_found'] as const;

export const MOMENT_ENDPOINTS = {
  feed: '/api/v1/moments',
} as const;

export const momentKeys = {
  all: ['moments'] as const,
  feed: () => [...momentKeys.all, 'feed'] as const,
};
