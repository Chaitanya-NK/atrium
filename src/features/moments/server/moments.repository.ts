import 'server-only';
import { callFn, execFn } from '@/server/db/call';
import { MOMENT_PAGE_SIZE } from '../constants/moments.constants';
import {
  CreatedMomentRowSchema,
  LikeResultRowSchema,
  MomentRowSchema,
  type MomentCursor,
  type MomentFeedPage,
} from '../schemas/moment.schema';

export const momentsRepository = {
  async listFeed(actorId: string, cursor: MomentCursor | null): Promise<MomentFeedPage> {
    // Ask for one extra row: if it comes back, there is another page.
    const rows = await callFn(
      'moment_list_feed',
      [actorId, cursor?.createdAt ?? null, cursor?.id ?? null, MOMENT_PAGE_SIZE + 1],
      MomentRowSchema,
    );
    const items = rows.slice(0, MOMENT_PAGE_SIZE);
    const last = items.at(-1);
    return {
      items,
      nextCursor:
        rows.length > MOMENT_PAGE_SIZE && last ? { createdAt: last.createdAt, id: last.id } : null,
    };
  },

  async create(actorId: string, body: string): Promise<{ id: string }> {
    const [row] = await callFn('moment_create', [actorId, body], CreatedMomentRowSchema);
    if (!row) throw new Error('moment_create returned no row');
    return row;
  },

  async toggleLike(actorId: string, momentId: string) {
    const [row] = await callFn('moment_toggle_like', [actorId, momentId], LikeResultRowSchema);
    if (!row) throw new Error('moment_toggle_like returned no row');
    return row;
  },

  remove(actorId: string, momentId: string): Promise<void> {
    return execFn('moment_delete', [actorId, momentId]);
  },
};
