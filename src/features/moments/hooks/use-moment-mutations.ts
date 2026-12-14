'use client';

import { useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { momentKeys } from '../constants/moments.constants';
import type { CreateMomentInput, Moment, MomentFeedPage } from '../schemas/moment.schema';
import {
  createMomentAction,
  deleteMomentAction,
  toggleMomentLikeAction,
} from '../server/moments.actions';

type Feed = InfiniteData<MomentFeedPage>;

export function useCreateMoment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateMomentInput) => {
      const result = await createMomentAction(input);
      if (!result.ok) throw new Error(result.code);
      return result.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: momentKeys.feeds() });
      void queryClient.invalidateQueries({ queryKey: momentKeys.rail() }); // trending may change
    },
  });
}

export function useDeleteMoment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (momentId: string) => {
      const result = await deleteMomentAction({ momentId });
      if (!result.ok) throw new Error(result.code);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: momentKeys.feeds() });
      void queryClient.invalidateQueries({ queryKey: momentKeys.rail() });
    },
  });
}

const flipLike = (m: Moment): Moment => ({
  ...m,
  likedByMe: !m.likedByMe,
  likeCount: m.likeCount + (m.likedByMe ? -1 : 1),
});

export function useToggleMomentLike() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (momentId: string) => {
      const result = await toggleMomentLikeAction({ momentId });
      if (!result.ok) throw new Error(result.code);
      return result.data;
    },
    // Optimistic everywhere the post is cached: every feed tab, and its own page.
    onMutate: async (momentId) => {
      await queryClient.cancelQueries({ queryKey: momentKeys.all });
      const feeds = queryClient.getQueriesData<Feed>({ queryKey: momentKeys.feeds() });
      const detail = queryClient.getQueryData<Moment>(momentKeys.detail(momentId));

      queryClient.setQueriesData<Feed>({ queryKey: momentKeys.feeds() }, (feed) =>
        feed
          ? {
              ...feed,
              pages: feed.pages.map((page) => ({
                ...page,
                items: page.items.map((m) => (m.id === momentId ? flipLike(m) : m)),
              })),
            }
          : feed,
      );
      if (detail) queryClient.setQueryData(momentKeys.detail(momentId), flipLike(detail));

      return { feeds, detail };
    },
    onError: (_error, momentId, context) => {
      context?.feeds.forEach(([key, data]) => queryClient.setQueryData(key, data));
      if (context?.detail) queryClient.setQueryData(momentKeys.detail(momentId), context.detail);
    },
    onSettled: (_data, _error, momentId) => {
      void queryClient.invalidateQueries({ queryKey: momentKeys.feeds() });
      void queryClient.invalidateQueries({ queryKey: momentKeys.detail(momentId) });
    },
  });
}
