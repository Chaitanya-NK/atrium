'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { welcomeApi } from '../api/welcome.api';
import { onboardingKeys } from '../constants/onboarding.constants';
import type {
  AddDocumentsInput,
  BankFormInput,
  KitFormInput,
  PersonalFormInput,
  PlanFormInput,
  RemoveDocumentInput,
} from '../schemas/welcome.schema';
import { useRefreshOnboarding } from './use-onboarding';

export function useWelcome() {
  return useQuery({ queryKey: onboardingKeys.welcome(), queryFn: welcomeApi.welcome });
}

/** What a joiner sent, for HR's page. */
export function useJoiner(id: string) {
  return useQuery({ queryKey: onboardingKeys.joiner(id), queryFn: () => welcomeApi.joiner(id) });
}

export function useSavePersonal() {
  const onSuccess = useRefreshOnboarding();
  return useMutation({
    mutationFn: (input: PersonalFormInput) => welcomeApi.savePersonal(input),
    onSuccess,
  });
}

export function useSaveBank() {
  const onSuccess = useRefreshOnboarding();
  return useMutation({
    mutationFn: (input: BankFormInput) => welcomeApi.saveBank(input),
    onSuccess,
  });
}

export function useAddDocuments() {
  const onSuccess = useRefreshOnboarding();
  return useMutation({
    mutationFn: (input: AddDocumentsInput) => welcomeApi.addDocuments(input),
    onSuccess,
  });
}

export function useRemoveDocument() {
  const onSuccess = useRefreshOnboarding();
  return useMutation({
    mutationFn: (input: RemoveDocumentInput) => welcomeApi.removeDocument(input),
    onSuccess,
  });
}

export function useSaveKit() {
  const onSuccess = useRefreshOnboarding();
  return useMutation({ mutationFn: (input: KitFormInput) => welcomeApi.saveKit(input), onSuccess });
}

/** HR or Finance: the full account number, once, and logged. */
export function useRevealBank() {
  return useMutation({
    mutationFn: (onboardingId: string) => welcomeApi.revealBank({ onboardingId }),
  });
}

/** The first-week plan, for the manager or HR; fetched while its editor is open. */
export function usePlan(id: string, enabled: boolean) {
  return useQuery({
    queryKey: onboardingKeys.plan(id),
    queryFn: () => welcomeApi.plan(id),
    enabled,
  });
}

export function useSavePlan() {
  const onSuccess = useRefreshOnboarding();
  return useMutation({
    mutationFn: (input: PlanFormInput) => welcomeApi.savePlan(input),
    onSuccess,
  });
}
