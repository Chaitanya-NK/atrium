import 'server-only';
import { randomUUID } from 'node:crypto';
import { callFn, execFn } from '@/server/db/call';
import { storage } from '@/server/storage/s3';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';
import {
  MOMENT_IMAGE_EXTENSIONS,
  MOMENT_IMAGE_MAX_BYTES,
  MOMENT_PAGE_SIZE,
  MOMENT_STORAGE_PREFIX,
} from '../constants/moments.constants';
import { MomentFeedFilter } from '../enums/moment.enums';
import {
  CelebrationRowSchema,
  CommentRowSchema,
  CompanyValueSchema,
  ComposerOptions,
  ComposerRowSchema,
  DeletedKeyRowSchema,
  IdRowSchema,
  LikeResultRowSchema,
  Moment,
  MomentComment,
  MomentRowSchema,
  TrendingRowSchema,
  WishInput,
  WishResultRowSchema,
  type CompanyValue,
  type CreateMomentInput,
  type MomentCursor,
  type MomentFeedPage,
  type MomentImageType,
  type MomentRail,
  type MomentUploadTarget,
} from '../schemas/moment.schema';
import type { z } from 'zod';

type MomentRow = z.output<typeof MomentRowSchema>;

/** Swap raw storage keys for temporary signed links. */
function withSignedImages(rows: MomentRow[]): Promise<Moment[]> {
  return Promise.all(
    rows.map(async ({ imageKeys, ...moment }) => ({
      ...moment,
      images: await Promise.all(imageKeys.map((key) => storage.signedUrl(key))),
    })),
  );
}

export const momentsRepository = {
  async listFeed(
    actorId: string,
    filter: MomentFeedFilter,
    topic: string | null,
    cursor: MomentCursor | null,
  ): Promise<MomentFeedPage> {
    const rows = await callFn(
      'moment_list_feed',
      [
        actorId,
        filter,
        topic,
        null,
        cursor?.createdAt ?? null,
        cursor?.id ?? null,
        MOMENT_PAGE_SIZE + 1,
      ],
      MomentRowSchema,
    );
    const items = await withSignedImages(rows.slice(0, MOMENT_PAGE_SIZE));
    const last = items.at(-1);
    return {
      items,
      nextCursor:
        rows.length > MOMENT_PAGE_SIZE && last ? { createdAt: last.createdAt, id: last.id } : null,
    };
  },

  async getMoment(actorId: string, momentId: string): Promise<Moment | null> {
    const rows = await callFn(
      'moment_list_feed',
      [actorId, MomentFeedFilter.Everyone, null, momentId, null, null, 1],
      MomentRowSchema,
    );
    const [moment] = await withSignedImages(rows);
    return moment ?? null;
  },

  listComments(actorId: string, momentId: string): Promise<MomentComment[]> {
    return callFn('moment_list_comments', [actorId, momentId], CommentRowSchema);
  },

  async addComment(actorId: string, momentId: string, body: string): Promise<{ id: string }> {
    const [row] = await callFn('moment_add_comment', [actorId, momentId, body], IdRowSchema);
    if (!row) throw new Error('moment_add_comment returned no row');
    return row;
  },

  deleteComment(actorId: string, commentId: string): Promise<void> {
    return execFn('moment_delete_comment', [actorId, commentId]);
  },

  async getRail(actorId: string): Promise<MomentRail> {
    const [celebrations, trending] = await Promise.all([
      callFn('moment_list_celebrations', [actorId, todayIn(APP_TIME_ZONE)], CelebrationRowSchema),
      callFn('moment_list_trending_topics', [actorId], TrendingRowSchema),
    ]);
    return { celebrations, trending };
  },

  listValues(actorId: string): Promise<CompanyValue[]> {
    return callFn('moment_list_values', [actorId], CompanyValueSchema);
  },

  async requestImageUpload(
    actorId: string,
    contentType: MomentImageType,
  ): Promise<MomentUploadTarget> {
    // Never use the user's file name: it may contain paths, odd characters or personal details.
    const key = `${MOMENT_STORAGE_PREFIX}/${randomUUID()}.${MOMENT_IMAGE_EXTENSIONS[contentType]}`;
    const [row] = await callFn('upload_create', [actorId, key, contentType], IdRowSchema);
    if (!row) throw new Error('upload_create returned no row');
    const target = await storage.createUpload(key, contentType, MOMENT_IMAGE_MAX_BYTES);
    return { uploadId: row.id, ...target };
  },

  async create(actorId: string, input: CreateMomentInput): Promise<{ id: string }> {
    const [row] = await callFn(
      'moment_create',
      [
        actorId,
        input.kind,
        input.body,
        input.uploadIds,
        input.taggedIds,
        input.kudosToId,
        input.kudosValue,
      ],
      IdRowSchema,
    );
    if (!row) throw new Error('moment_create returned no row');
    return row;
  },

  async toggleLike(actorId: string, momentId: string) {
    const [row] = await callFn('moment_toggle_like', [actorId, momentId], LikeResultRowSchema);
    if (!row) throw new Error('moment_toggle_like returned no row');
    return row;
  },

  async remove(actorId: string, momentId: string): Promise<void> {
    const rows = await callFn('moment_delete', [actorId, momentId], DeletedKeyRowSchema);
    await storage.remove(rows.map((r) => r.storage_key)).catch((error: unknown) => {
      // The post is already gone; a leftover file is harmless and will be cleaned up later.
      console.error('Failed to delete moment images from storage', error);
    });
  },

  async getComposerOptions(actorId: string): Promise<ComposerOptions> {
    const [[row], values] = await Promise.all([
      callFn('moment_composer_options', [actorId], ComposerRowSchema),
      callFn('moment_list_values', [actorId], CompanyValueSchema),
    ]);
    if (!row) throw new Error('moment_composer_options returned no row');
    return { me: { id: row.employeeId, name: row.name }, canAnnounce: row.canAnnounce, values };
  },

  async toggleWish(actorId: string, input: WishInput) {
    const [row] = await callFn(
      'celebration_toggle_wish',
      [actorId, input.employeeId, input.kind, todayIn(APP_TIME_ZONE)],
      WishResultRowSchema,
    );
    if (!row) throw new Error('celebration_toggle_wish returned no row');
    return row;
  },
};
