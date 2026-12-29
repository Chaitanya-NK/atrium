'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationsKeysRoot } from '../utils/query-roots';
import { announcementsApi } from '../api/announcements.api';
import { announcementsKeys, type AnnouncementFilter } from '../constants/announcements.constants';
import type { AnnouncementFormValues } from '../schemas/announcements.schema';

export function useAnnouncements(filter: AnnouncementFilter) {
  return useQuery({
    queryKey: announcementsKeys.list(filter),
    queryFn: () => announcementsApi.list(filter),
  });
}

export function useBanner() {
  return useQuery({ queryKey: announcementsKeys.banner(), queryFn: announcementsApi.banner });
}

export function useAudienceOptions(enabled: boolean) {
  return useQuery({
    queryKey: announcementsKeys.options(),
    queryFn: announcementsApi.options,
    enabled,
    staleTime: 5 * 60_000,
  });
}

export function useReach(groups: string) {
  return useQuery({
    queryKey: announcementsKeys.reach(groups),
    queryFn: () => announcementsApi.reach(groups),
  });
}

export function useWaitingPeople(id: string | null) {
  return useQuery({
    queryKey: announcementsKeys.waiting(id ?? ''),
    queryFn: () => announcementsApi.waiting(id ?? ''),
    enabled: id !== null,
  });
}

/** Everything that shows an announcement, and the bell, may change. */
function useRefresh() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: announcementsKeys.all });
    void queryClient.invalidateQueries({ queryKey: notificationsKeysRoot });
  };
}

export function useSaveAnnouncement() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input: AnnouncementFormValues) => announcementsApi.save(input),
    onSuccess: refresh,
  });
}

export function useDeleteAnnouncement() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => announcementsApi.remove({ id }),
    onSuccess: refresh,
  });
}

export function useOpenAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => announcementsApi.open({ id }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: announcementsKeys.all }),
  });
}

export function useConfirmAnnouncement() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => announcementsApi.confirm({ id }),
    onSuccess: refresh,
  });
}

export function useCloseBanner() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => announcementsApi.closeBanner({ id }),
    onSuccess: refresh,
  });
}
