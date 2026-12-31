import { RoleKey } from '@/shared/enums/role-key.enum';

/** Who can create and manage events (the database checks announcement.manage again). */
export const EVENT_MANAGE_ROLES: readonly RoleKey[] = [RoleKey.Hr, RoleKey.Ceo, RoleKey.Admin];

export const EVENT_MODES = ['in_person', 'online', 'both'] as const;
export type EventMode = (typeof EVENT_MODES)[number];
export const EVENT_ANSWERS = ['going', 'maybe', 'no'] as const;
export type EventAnswer = (typeof EVENT_ANSWERS)[number];
export const EVENT_WHEN = ['upcoming', 'past'] as const;
export type EventWhen = (typeof EVENT_WHEN)[number];

export const TITLE_MAX = 120;
export const ABOUT_MAX = 3000;
export const NOTE_MAX = 300;

export const ANSWER_RULES = [
  'not_found',
  'cancelled',
  'over',
  'replies_closed',
  'note_too_long',
] as const;
export const SAVE_RULES = [
  'invalid_title',
  'about_too_long',
  'ends_before_start',
  'in_the_past',
  'reply_after_start',
  'needs_office',
  'needs_link',
  'invalid_capacity',
  'no_audience',
  'invalid_audience',
  'not_found',
  'cancelled',
] as const;
export const PHOTO_RULES = ['no_photos'] as const;

export const EVENTS_ENDPOINTS = {
  list: '/api/v1/events',
  going: (id: string) => `/api/v1/events/${id}/going`,
  attendees: (id: string) => `/api/v1/events/${id}/attendees`,
  photoPosts: '/api/v1/events/photo-posts',
  /** A file download, not JSON. */
  ics: (id: string) => `/api/v1/events/${id}/ics`,
} as const;

export const eventsKeys = {
  all: ['events'] as const,
  list: (when: string) => [...eventsKeys.all, 'list', when] as const,
  going: (id: string) => [...eventsKeys.all, 'going', id] as const,
  attendees: (id: string) => [...eventsKeys.all, 'attendees', id] as const,
  photoPosts: () => [...eventsKeys.all, 'photo-posts'] as const,
};
