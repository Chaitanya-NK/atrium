'use client';

import { useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { momentKeys } from '../constants/moments.constants';
import type { CreateMomentInput, MomentFeedPage } from '../schemas/moment.schema';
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

export function useToggleMomentLike() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (momentId: string) => {
      const result = await toggleMomentLikeAction({ momentId });
      if (!result.ok) throw new Error(result.code);
      return result.data;
    },
    // Optimistic, in every cached tab: the same post can appear under Everyone and Kudos.
    onMutate: async (momentId) => {
      await queryClient.cancelQueries({ queryKey: momentKeys.feeds() });
      const previous = queryClient.getQueriesData<Feed>({ queryKey: momentKeys.feeds() });
      queryClient.setQueriesData<Feed>({ queryKey: momentKeys.feeds() }, (feed) =>
        feed
          ? {
              ...feed,
              pages: feed.pages.map((page) => ({
                ...page,
                items: page.items.map((m) =>
                  m.id === momentId
                    ? {
                        ...m,
                        likedByMe: !m.likedByMe,
                        likeCount: m.likeCount + (m.likedByMe ? -1 : 1),
                      }
                    : m,
                ),
              })),
            }
          : feed,
      );
      return { previous };
    },
    onError: (_error, _momentId, context) => {
      context?.previous.forEach(([key, data]) => queryClient.setQueryData(key, data));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: momentKeys.feeds() }),
  });
}
