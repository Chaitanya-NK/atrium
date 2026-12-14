'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { momentsApi } from '../api/moments.api';
import { momentKeys } from '../constants/moments.constants';
import type { MomentCursor } from '../schemas/moment.schema';

export function useMomentFeed() {
  return useInfiniteQuery({
    queryKey: momentKeys.feed(),
    queryFn: ({ pageParam }) => momentsApi.getFeed(pageParam),
    initialPageParam: null as MomentCursor | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}
