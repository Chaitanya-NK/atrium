'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { exitsApi } from '../api/exits.api';
import { exitsKeys } from '../constants/exits.constants';
import type {
  ApproveLetterInput,
  ContactInput,
  SaveLetterInput,
  SaveTemplateInput,
  SettingsInput,
} from '../schemas/exits.schema';

export function usePersonExit(employeeId: string) {
  return useQuery({
    queryKey: exitsKeys.person(employeeId),
    queryFn: () => exitsApi.person(employeeId),
  });
}

export function useLetterTemplates() {
  return useQuery({ queryKey: exitsKeys.templates(), queryFn: exitsApi.templates });
}

export function useMyExit() {
  return useQuery({ queryKey: exitsKeys.mine(), queryFn: exitsApi.mine });
}

function useRefresh() {
  const queryClient = useQueryClient();
  return (result: { ok: boolean }) => {
    if (!result.ok) return;
    void queryClient.invalidateQueries({ queryKey: exitsKeys.all });
    // A sent letter lands in Documents.
    void queryClient.invalidateQueries({ queryKey: ['documents'] });
  };
}

export function useSaveLetter() {
  const onSuccess = useRefresh();
  return useMutation({
    mutationFn: (input: SaveLetterInput) => exitsApi.saveLetter(input),
    onSuccess,
  });
}

export function useApproveLetter() {
  const onSuccess = useRefresh();
  return useMutation({
    mutationFn: (input: ApproveLetterInput) => exitsApi.approve(input),
    onSuccess,
  });
}

export function useSaveContact() {
  const onSuccess = useRefresh();
  return useMutation({
    mutationFn: (input: ContactInput) => exitsApi.saveContact(input),
    onSuccess,
  });
}

export function useSaveTemplate() {
  const onSuccess = useRefresh();
  return useMutation({
    mutationFn: (input: SaveTemplateInput) => exitsApi.saveTemplate(input),
    onSuccess,
  });
}

export function useSaveSettings() {
  const onSuccess = useRefresh();
  return useMutation({
    mutationFn: (input: SettingsInput) => exitsApi.saveSettings(input),
    onSuccess,
  });
}
