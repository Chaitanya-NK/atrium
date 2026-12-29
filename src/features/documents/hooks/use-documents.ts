'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { documentsApi } from '../api/documents.api';
import { documentsKeys } from '../constants/documents.constants';
import type {
  AddDocumentInput,
  RemindInput,
  RemoveDocumentInput,
  RemoveRequiredTypeInput,
  RequiredTypeFormInput,
  UpdateDocumentInput,
} from '../schemas/documents.schema';

export function useMyDocuments() {
  return useQuery({ queryKey: documentsKeys.mine(), queryFn: documentsApi.mine });
}

export function usePersonDocuments(employeeId: string) {
  return useQuery({
    queryKey: documentsKeys.person(employeeId),
    queryFn: () => documentsApi.person(employeeId),
  });
}

export function useRequiredTypes() {
  return useQuery({ queryKey: documentsKeys.types(), queryFn: documentsApi.types });
}

/** Any change refreshes every documents view (and onboarding's, which shows welcome files). */
function useRefresh() {
  const queryClient = useQueryClient();
  return (result: { ok: boolean }) => {
    if (!result.ok) return;
    void queryClient.invalidateQueries({ queryKey: documentsKeys.all });
    void queryClient.invalidateQueries({ queryKey: ['onboarding'] });
  };
}

export function useAddDocument() {
  const onSuccess = useRefresh();
  return useMutation({
    mutationFn: (input: AddDocumentInput) => documentsApi.add(input),
    onSuccess,
  });
}

export function useUpdateDocument() {
  const onSuccess = useRefresh();
  return useMutation({
    mutationFn: (input: UpdateDocumentInput) => documentsApi.update(input),
    onSuccess,
  });
}

export function useRemoveDocument() {
  const onSuccess = useRefresh();
  return useMutation({
    mutationFn: (input: RemoveDocumentInput) => documentsApi.remove(input),
    onSuccess,
  });
}

export function useSaveRequiredType() {
  const onSuccess = useRefresh();
  return useMutation({
    mutationFn: (input: RequiredTypeFormInput) => documentsApi.saveRequiredType(input),
    onSuccess,
  });
}

export function useRemoveRequiredType() {
  const onSuccess = useRefresh();
  return useMutation({
    mutationFn: (input: RemoveRequiredTypeInput) => documentsApi.removeRequiredType(input),
    onSuccess,
  });
}

export function useRemindMissing() {
  return useMutation({ mutationFn: (input: RemindInput) => documentsApi.remind(input) });
}
