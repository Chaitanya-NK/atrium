import 'server-only';
import { callFn, execFn } from '@/server/db/call';
import { PAGE_LIMIT } from '../constants/notifications.constants';
import {
  CountsRowSchema,
  NotificationRowSchema,
  PrefRowSchema,
  type NotificationList,
  type SavePrefInput,
} from '../schemas/notifications.schema';

export const notificationsRepository = {
  async list(
    actorId: string,
    filter: string | undefined,
    before: string | undefined,
    limit: number | undefined,
    pinNeeds: boolean,
  ): Promise<NotificationList> {
    const size = limit ?? PAGE_LIMIT;
    const rows = await callFn(
      'notifications_list',
      [actorId, filter ?? 'all', before ?? null, size + 1, pinNeeds],
      NotificationRowSchema,
    );
    const items = rows.slice(0, size);
    // The page is in time order, so the last one's time is where the next page starts.
    const last = items.at(-1);
    return { items, next: !pinNeeds && rows.length > size && last ? last.createdAt : null };
  },

  async counts(actorId: string) {
    const [row] = await callFn('notifications_counts', [actorId], CountsRowSchema);
    return row ?? { unread: 0, needs: 0 };
  },

  async prefs(actorId: string) {
    return { prefs: await callFn('notification_prefs_get', [actorId], PrefRowSchema) };
  },

  markRead(actorId: string, ids: string[] | null): Promise<void> {
    return execFn('notifications_mark_read', [actorId, ids]);
  },

  dismiss(actorId: string, ids: string[]): Promise<void> {
    return execFn('notifications_dismiss', [actorId, ids]);
  },

  savePref(actorId: string, input: SavePrefInput): Promise<void> {
    return execFn('notification_prefs_save', [actorId, input.kind, input.email]);
  },
};
