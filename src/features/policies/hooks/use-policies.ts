'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { policiesApi } from '../api/policies.api';
import { policiesKeys } from '../constants/policies.constants';
import type {
  AckInput,
  CreatePolicyInput,
  PublishVersionInput,
  RemindInput,
  RetireInput,
  UpdatePolicyInput,
} from '../schemas/policies.schema';

export function usePolicies() {
  return useQuery({ queryKey: policiesKeys.list(), queryFn: policiesApi.list });
}

export function usePolicy(id: string) {
  return useQuery({ queryKey: policiesKeys.policy(id), queryFn: () => policiesApi.policy(id) });
}

export function useManagePolicies() {
  return useQuery({ queryKey: policiesKeys.manage(), queryFn: policiesApi.manage });
}

export function usePendingPeople(id: string | null) {
  return useQuery({
    queryKey: policiesKeys.pending(id ?? 'none'),
    queryFn: () => policiesApi.pending(id!),
    enabled: id !== null,
  });
}

/**
 * Any change refreshes the policy views, onboarding (a joiner's to-do follows), and the page's
 * server parts, so the sidebar's count catches up.
 */
function useRefresh() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return (result: { ok: boolean }) => {
    if (!result.ok) return;
    void queryClient.invalidateQueries({ queryKey: policiesKeys.all });
    void queryClient.invalidateQueries({ queryKey: ['onboarding'] });
    router.refresh();
  };
}

export function useAckPolicy() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: (input: AckInput) => policiesApi.ack(input), onSuccess });
}

export function useCreatePolicy() {
  const onSuccess = useRefresh();
  return useMutation({
    mutationFn: (input: CreatePolicyInput) => policiesApi.create(input),
    onSuccess,
  });
}

export function usePublishVersion() {
  const onSuccess = useRefresh();
  return useMutation({
    mutationFn: (input: PublishVersionInput) => policiesApi.publish(input),
    onSuccess,
  });
}

export function useUpdatePolicy() {
  const onSuccess = useRefresh();
  return useMutation({
    mutationFn: (input: UpdatePolicyInput) => policiesApi.update(input),
    onSuccess,
  });
}

export function useRetirePolicy() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: (input: RetireInput) => policiesApi.retire(input), onSuccess });
}

export function useRemindPolicy() {
  return useMutation({ mutationFn: (input: RemindInput) => policiesApi.remind(input) });
}
