'use client';

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationsApi } from '../api/notifications.api';
import {
  BELL_LIMIT,
  notificationsKeys,
  PAGE_LIMIT,
  POLL_MS,
} from '../constants/notifications.constants';
import type { DismissInput, MarkReadInput, SavePrefInput } from '../schemas/notifications.schema';

/** The bell: the latest few, checked every minute and when the tab comes back into view. */
export function useBell() {
  return useQuery({
    queryKey: notificationsKeys.bell(),
    queryFn: () => notificationsApi.list({ limit: BELL_LIMIT, bell: '1' }),
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

export function useNotificationPage(filter: string) {
  return useInfiniteQuery({
    queryKey: notificationsKeys.page(filter),
    queryFn: ({ pageParam }) =>
      notificationsApi.list({ filter, before: pageParam ?? undefined, limit: PAGE_LIMIT }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next,
    refetchInterval: POLL_MS,
  });
}

export function useNotificationCounts() {
  return useQuery({
    queryKey: notificationsKeys.counts(),
    queryFn: notificationsApi.counts,
    refetchInterval: POLL_MS,
  });
}

export function useNotificationPrefs() {
  return useQuery({ queryKey: notificationsKeys.prefs(), queryFn: notificationsApi.prefs });
}

function useRefresh() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: notificationsKeys.all });
}

export function useMarkRead() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input: MarkReadInput) => notificationsApi.markRead(input),
    onSuccess: refresh,
  });
}

export function useDismiss() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input: DismissInput) => notificationsApi.dismiss(input),
    onSuccess: refresh,
  });
}

export function useSavePref() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input: SavePrefInput) => notificationsApi.savePref(input),
    onSuccess: refresh,
  });
}
