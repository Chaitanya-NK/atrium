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
  uploadImage(
    target: MomentUploadTarget,
    file: File,
    { onProgress, signal }: UploadOptions = {},
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const form = new FormData();
      for (const [name, value] of Object.entries(target.fields)) form.append(name, value);
      form.append('file', file); // must be last: S3 ignores any field after the file

      const xhr = new XMLHttpRequest();
      xhr.open('POST', target.url);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100));
      };
      xhr.onload = () =>
        xhr.status >= 200 && xhr.status < 300
          ? resolve()
          : reject(new Error(`upload_failed_${xhr.status}`));
      xhr.onerror = () => reject(new Error('upload_network_error'));
      xhr.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'));
      signal?.addEventListener('abort', () => xhr.abort(), { once: true });
      xhr.send(form);
    });
  },

  getMoment: (id: string) => httpClient.get(MOMENT_ENDPOINTS.detail(id), {}, MomentSchema),

  getComments: (id: string) =>
    httpClient.get(MOMENT_ENDPOINTS.comments(id), {}, z.array(CommentSchema)),
};
