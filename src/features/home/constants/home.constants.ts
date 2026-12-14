export const HOME_ENDPOINTS = {
  summary: '/api/v1/home',
} as const;

export const homeKeys = {
  all: ['home'] as const,
  summary: () => [...homeKeys.all, 'summary'] as const,
};
