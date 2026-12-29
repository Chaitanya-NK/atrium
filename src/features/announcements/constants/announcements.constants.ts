import { RoleKey } from '@/shared/enums/role-key.enum';

/** Who can post and manage (the database checks announcement.manage again). */
export const ANNOUNCEMENT_MANAGE_ROLES: readonly RoleKey[] = [
  RoleKey.Hr,
  RoleKey.Ceo,
  RoleKey.Admin,
];

export const ANNOUNCEMENT_FILTERS = ['current', 'confirm', 'unread', 'past', 'all'] as const;
export type AnnouncementFilter = (typeof ANNOUNCEMENT_FILTERS)[number];

export const AUDIENCE_KINDS = ['department', 'location', 'team'] as const;
export type AudienceKind = (typeof AUDIENCE_KINDS)[number];

export const TITLE_MAX = 120;
export const BODY_MAX = 5000;

export const SAVE_RULES = [
  'invalid_title',
  'invalid_body',
  'no_audience',
  'invalid_audience',
  'ends_before_publish',
  'not_found',
] as const;
export const CONFIRM_RULES = ['not_found'] as const;

export const ANNOUNCEMENTS_ENDPOINTS = {
  list: '/api/v1/announcements',
  banner: '/api/v1/announcements/banner',
  options: '/api/v1/announcements/audience',
  reach: '/api/v1/announcements/reach',
  waiting: (id: string) => `/api/v1/announcements/${id}/waiting`,
} as const;

export const announcementsKeys = {
  all: ['announcements'] as const,
  list: (filter: string) => [...announcementsKeys.all, 'list', filter] as const,
  banner: () => [...announcementsKeys.all, 'banner'] as const,
  options: () => [...announcementsKeys.all, 'options'] as const,
  reach: (key: string) => [...announcementsKeys.all, 'reach', key] as const,
  waiting: (id: string) => [...announcementsKeys.all, 'waiting', id] as const,
};
