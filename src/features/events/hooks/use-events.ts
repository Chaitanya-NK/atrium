'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { eventsApi } from '../api/events.api';
import { eventsKeys, type EventWhen } from '../constants/events.constants';
import type { AnswerInput, EventFormValues, LinkPhotosInput } from '../schemas/events.schema';

export const useEvents = (when: EventWhen) =>
  useQuery({ queryKey: eventsKeys.list(when), queryFn: () => eventsApi.list(when) });

export const useGoing = (id: string) =>
  useQuery({ queryKey: eventsKeys.going(id), queryFn: () => eventsApi.going(id) });

export const useAttendees = (id: string, enabled: boolean) =>
  useQuery({ queryKey: eventsKeys.attendees(id), queryFn: () => eventsApi.attendees(id), enabled });

export const usePhotoPosts = (enabled: boolean) =>
  useQuery({ queryKey: eventsKeys.photoPosts(), queryFn: eventsApi.photoPosts, enabled });

function useRefresh() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: eventsKeys.all });
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };
}

export function useAnswer() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (i: AnswerInput) => eventsApi.answer(i), onSuccess: refresh });
}

export function useSaveEvent() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (i: EventFormValues) => eventsApi.save(i), onSuccess: refresh });
}

export function useCancelEvent() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (id: string) => eventsApi.cancel({ id }), onSuccess: refresh });
}

export function useLinkPhotos() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (i: LinkPhotosInput) => eventsApi.linkPhotos(i),
    onSuccess: refresh,
  });
}
