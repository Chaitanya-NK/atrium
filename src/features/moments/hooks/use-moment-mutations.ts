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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: momentKeys.feed() }),
  });
}

export function useDeleteMoment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (momentId: string) => {
      const result = await deleteMomentAction({ momentId });
      if (!result.ok) throw new Error(result.code);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: momentKeys.feed() }),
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
    // Optimistic: flip the heart now, roll back if the server says no.
    onMutate: async (momentId) => {
      await queryClient.cancelQueries({ queryKey: momentKeys.feed() });
      const previous = queryClient.getQueryData<Feed>(momentKeys.feed());
      queryClient.setQueryData<Feed>(momentKeys.feed(), (feed) =>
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
      if (context?.previous) queryClient.setQueryData(momentKeys.feed(), context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: momentKeys.feed() }),
  });
}
