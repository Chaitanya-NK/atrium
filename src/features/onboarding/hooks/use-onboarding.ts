'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { onboardingApi } from '../api/onboarding.api';
import { onboardingKeys } from '../constants/onboarding.constants';
import type {
  AddTaskFormInput,
  RemoveTaskInput,
  SetBuddyInput,
  SetDoneInput,
  TemplateRemoveInput,
  TemplateTaskFormInput,
} from '../schemas/onboarding.schema';

export function useOnboardingViewer() {
  return useQuery({ queryKey: onboardingKeys.viewer(), queryFn: onboardingApi.viewer });
}

export function useOnboardingBoard(enabled: boolean) {
  return useQuery({ queryKey: onboardingKeys.board(), queryFn: onboardingApi.board, enabled });
}

export function useMyOnboardingTasks(enabled = true) {
  return useQuery({ queryKey: onboardingKeys.mine(), queryFn: onboardingApi.mine, enabled });
}

export function useChecklist(id: string) {
  return useQuery({
    queryKey: onboardingKeys.checklist(id),
    queryFn: () => onboardingApi.checklist(id),
  });
}

export function useTemplates() {
  return useQuery({ queryKey: onboardingKeys.templates(), queryFn: onboardingApi.templates });
}

/** A tick moves the board, the person's page and someone's own list, so all of them refresh. */
export function useRefreshOnboarding() {
  const queryClient = useQueryClient();
  return (result: { ok: boolean }) => {
    if (result.ok) void queryClient.invalidateQueries({ queryKey: onboardingKeys.all });
  };
}

export function useSetTaskDone() {
  const onSuccess = useRefreshOnboarding();
  return useMutation({
    mutationFn: (input: SetDoneInput) => onboardingApi.setDone(input),
    onSuccess,
  });
}

export function useAddTask() {
  const onSuccess = useRefreshOnboarding();
  return useMutation({
    mutationFn: (input: AddTaskFormInput) => onboardingApi.addTask(input),
    onSuccess,
  });
}

export function useRemoveTask() {
  const onSuccess = useRefreshOnboarding();
  return useMutation({
    mutationFn: (input: RemoveTaskInput) => onboardingApi.removeTask(input),
    onSuccess,
  });
}

export function useSetBuddy() {
  const onSuccess = useRefreshOnboarding();
  return useMutation({
    mutationFn: (input: SetBuddyInput) => onboardingApi.setBuddy(input),
    onSuccess,
  });
}

export function useSaveTemplateTask() {
  const onSuccess = useRefreshOnboarding();
  return useMutation({
    mutationFn: (input: TemplateTaskFormInput) => onboardingApi.saveTemplateTask(input),
    onSuccess,
  });
}

export function useRemoveTemplateTask() {
  const onSuccess = useRefreshOnboarding();
  return useMutation({
    mutationFn: (input: TemplateRemoveInput) => onboardingApi.removeTemplateTask(input),
    onSuccess,
  });
}
