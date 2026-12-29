import { httpClient } from '@/shared/lib/http-client';
import { NOTIFICATIONS_ENDPOINTS } from '../constants/notifications.constants';
import { CountsSchema, ListSchema, PrefsSchema } from '../schemas/notifications.schema';
import { dismissAction, markReadAction, savePrefAction } from '../server/notifications.actions';

export const notificationsApi = {
  list: (query: { filter?: string; before?: string; limit?: number; bell?: '1' }) =>
    httpClient.get(NOTIFICATIONS_ENDPOINTS.list, query, ListSchema),
  counts: () => httpClient.get(NOTIFICATIONS_ENDPOINTS.counts, {}, CountsSchema),
  prefs: () => httpClient.get(NOTIFICATIONS_ENDPOINTS.prefs, {}, PrefsSchema),
  markRead: markReadAction,
  dismiss: dismissAction,
  savePref: savePrefAction,
};
