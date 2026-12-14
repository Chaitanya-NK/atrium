'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { momentsApi } from '../api/moments.api';
import { momentKeys } from '../constants/moments.constants';
import type { MomentFeedFilter } from '../enums/moment.enums';
import type { MomentCursor } from '../schemas/moment.schema';

export function useMomentFeed(filter: MomentFeedFilter, topic: string | null) {
  return useInfiniteQuery({
    queryKey: momentKeys.feed(filter, topic),
    queryFn: ({ pageParam }) => momentsApi.getFeed(filter, topic, pageParam),
    initialPageParam: null as MomentCursor | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}
