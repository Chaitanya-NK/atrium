import { NotificationKind } from '../enums/notifications.enums';

export const NOTIFICATION_KINDS: readonly NotificationKind[] = Object.values(NotificationKind);
/** How often the bell looks for new ones (it also looks when you come back to the tab). */
export const POLL_MS = 60_000;
export const BELL_LIMIT = 20;
export const PAGE_LIMIT = 40;

export const PREF_RULES = ['locked'] as const;

export const NOTIFICATIONS_ENDPOINTS = {
  list: '/api/v1/notifications',
  counts: '/api/v1/notifications/counts',
  prefs: '/api/v1/notifications/prefs',
} as const;

export const notificationsKeys = {
  all: ['notifications'] as const,
  bell: () => [...notificationsKeys.all, 'bell'] as const,
  page: (filter: string) => [...notificationsKeys.all, 'page', filter] as const,
  counts: () => [...notificationsKeys.all, 'counts'] as const,
  prefs: () => [...notificationsKeys.all, 'prefs'] as const,
};
