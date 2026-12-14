import { httpClient } from '@/shared/lib/http-client';
import { MOMENT_ENDPOINTS } from '../constants/moments.constants';
import { MomentFeedPageSchema, type MomentCursor } from '../schemas/moment.schema';

export const momentsApi = {
  getFeed: (cursor: MomentCursor | null) =>
    httpClient.get(
      MOMENT_ENDPOINTS.feed,
      cursor ? { before: cursor.createdAt, beforeId: cursor.id } : {},
      MomentFeedPageSchema,
    ),
};
