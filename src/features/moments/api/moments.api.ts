import { z } from 'zod';
import { httpClient } from '@/shared/lib/http-client';
import { MOMENT_ENDPOINTS } from '../constants/moments.constants';
import type { MomentFeedFilter } from '../enums/moment.enums';
import {
  CommentSchema,
  ComposerOptionsSchema,
  MomentFeedPageSchema,
  MomentRailSchema,
  MomentSchema,
  type MomentCursor,
  type MomentUploadTarget,
} from '../schemas/moment.schema';
import type { UploadOptions } from '../types/moment.types';
import { uploadToStorage } from '@/shared/lib/direct-upload';

export const momentsApi = {
  getFeed: (filter: MomentFeedFilter, topic: string | null, cursor: MomentCursor | null) =>
    httpClient.get(
      MOMENT_ENDPOINTS.feed,
      {
        filter,
        ...(topic ? { topic } : {}),
        ...(cursor ? { before: cursor.createdAt, beforeId: cursor.id } : {}),
      },
      MomentFeedPageSchema,
    ),

  getRail: () => httpClient.get(MOMENT_ENDPOINTS.rail, {}, MomentRailSchema),

  getComposer: () => httpClient.get(MOMENT_ENDPOINTS.composer, {}, ComposerOptionsSchema),

  /** Sends the file straight to S3. Uses XMLHttpRequest because fetch can't report upload progress. */
  uploadImage: (target: MomentUploadTarget, file: File, options?: UploadOptions) =>
    uploadToStorage(target, file, options),

  getMoment: (id: string) => httpClient.get(MOMENT_ENDPOINTS.detail(id), {}, MomentSchema),

  getComments: (id: string) =>
    httpClient.get(MOMENT_ENDPOINTS.comments(id), {}, z.array(CommentSchema)),
};
