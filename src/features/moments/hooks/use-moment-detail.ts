'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { momentsApi } from '../api/moments.api';
import { momentKeys } from '../constants/moments.constants';
import { addCommentAction, deleteCommentAction } from '../server/moments.actions';

export function useMoment(id: string) {
  return useQuery({ queryKey: momentKeys.detail(id), queryFn: () => momentsApi.getMoment(id) });
}

export function useMomentComments(id: string) {
  return useQuery({ queryKey: momentKeys.comments(id), queryFn: () => momentsApi.getComments(id) });
}

/** After a comment changes: refresh the thread, the post's count, and the feed's counts. */
function useRefreshAfterComment(momentId: string) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: momentKeys.comments(momentId) });
    void queryClient.invalidateQueries({ queryKey: momentKeys.detail(momentId) });
    void queryClient.invalidateQueries({ queryKey: momentKeys.feeds() });
  };
}

export function useAddComment(momentId: string) {
  const refresh = useRefreshAfterComment(momentId);
  return useMutation({
    mutationFn: async (body: string) => {
      const result = await addCommentAction({ momentId, body });
      if (!result.ok) throw new Error(result.code);
      return result.data;
    },
    onSuccess: refresh,
  });
}

export function useDeleteComment(momentId: string) {
  const refresh = useRefreshAfterComment(momentId);
  return useMutation({
    mutationFn: async (commentId: string) => {
      const result = await deleteCommentAction({ commentId });
      if (!result.ok) throw new Error(result.code);
    },
    onSuccess: refresh,
  });
}
