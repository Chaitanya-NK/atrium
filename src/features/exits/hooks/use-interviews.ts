'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { exitsApi } from '../api/exits.api';
import { exitsKeys } from '../constants/exits.constants';
import type { InterviewFormValues, SaveNotesInput } from '../schemas/interviews.schema';

export function useMyInterview() {
  return useQuery({ queryKey: exitsKeys.interviewMine(), queryFn: exitsApi.interviewMine });
}

export function useInterviewFor(employeeId: string) {
  return useQuery({
    queryKey: exitsKeys.interviewFor(employeeId),
    queryFn: () => exitsApi.interviewFor(employeeId),
  });
}

export function useExitInsights(asCeo: boolean) {
  return useQuery({ queryKey: exitsKeys.insights(asCeo), queryFn: () => exitsApi.insights(asCeo) });
}

/** Sending the form also clears the sidebar's badge, which the server works out. */
export function useSaveInterview() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: (input: InterviewFormValues) => exitsApi.saveInterview(input),
    onSuccess: (result) => {
      if (!result.ok) return;
      void queryClient.invalidateQueries({ queryKey: exitsKeys.interviewMine() });
      router.refresh();
    },
  });
}

export function useSaveNotes() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveNotesInput) => exitsApi.saveNotes(input),
    onSuccess: (result, input) => {
      if (!result.ok) return;
      void queryClient.invalidateQueries({ queryKey: exitsKeys.interviewFor(input.employeeId) });
      void queryClient.invalidateQueries({ queryKey: [...exitsKeys.all, 'insights'] });
    },
  });
}
