import { z } from 'zod';
import { httpClient } from '@/shared/lib/http-client';
import { MOMENT_ENDPOINTS } from '../constants/moments.constants';
import type { MomentFeedFilter } from '../enums/moment.enums';
import {
  CompanyValueSchema,
  MomentFeedPageSchema,
  MomentRailSchema,
  type MomentCursor,
  type MomentUploadTarget,
} from '../schemas/moment.schema';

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

  getValues: () => httpClient.get(MOMENT_ENDPOINTS.values, {}, z.array(CompanyValueSchema)),

  /** Sends the file straight to S3 using the signed form fields. */
  async uploadImage(target: MomentUploadTarget, file: File): Promise<void> {
    const form = new FormData();
    for (const [name, value] of Object.entries(target.fields)) form.append(name, value);
    form.append('file', file); // must be last: S3 ignores any field after the file
    const response = await fetch(target.url, { method: 'POST', body: form });
    if (!response.ok) throw new Error(`upload_failed_${response.status}`);
  },
};
