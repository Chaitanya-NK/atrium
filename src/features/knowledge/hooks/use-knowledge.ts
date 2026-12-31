'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { knowledgeApi } from '../api/knowledge.api';
import { knowledgeKeys, type KbSpace } from '../constants/knowledge.constants';
import type { EntrySaveInput, FilesAddInput } from '../schemas/knowledge.schema';

export const useSpaces = () =>
  useQuery({ queryKey: knowledgeKeys.spaces(), queryFn: knowledgeApi.spaces });

export const useEntries = (space: KbSpace) =>
  useQuery({ queryKey: knowledgeKeys.entries(space), queryFn: () => knowledgeApi.entries(space) });

export const useOwners = (space: KbSpace, enabled: boolean) =>
  useQuery({
    queryKey: knowledgeKeys.owners(space),
    queryFn: () => knowledgeApi.owners(space),
    enabled,
  });

export const useFeed = (which: 'popular' | 'recent') =>
  useQuery({ queryKey: knowledgeKeys.feed(which), queryFn: () => knowledgeApi.feed(which) });

export const useEntry = (id: string) =>
  useQuery({
    queryKey: knowledgeKeys.entry(id),
    queryFn: () => knowledgeApi.entry(id),
    retry: false,
  });

export const useEditEntry = (id: string | null) =>
  useQuery({
    queryKey: knowledgeKeys.edit(id ?? ''),
    queryFn: () => knowledgeApi.edit(id ?? ''),
    enabled: id !== null,
    retry: false,
  });

export const useVersions = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: knowledgeKeys.versions(id),
    queryFn: () => knowledgeApi.versions(id),
    enabled,
  });

export const usePolicyOptions = () =>
  useQuery({ queryKey: knowledgeKeys.policies(), queryFn: knowledgeApi.policies });

function useRefresh() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: knowledgeKeys.all });
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };
}

export function useSaveEntry() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (i: EntrySaveInput) => knowledgeApi.save(i),
    onSuccess: refresh,
  });
}

export function useRestoreVersion() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (i: { id: string; version: number }) => knowledgeApi.restore(i),
    onSuccess: refresh,
  });
}

export function useEntryAction(kind: 'discardDraft' | 'markReviewed' | 'remove') {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => knowledgeApi[kind]({ id }),
    onSuccess: refresh,
  });
}

export function useVote() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (i: { id: string; helpful: boolean | null }) => knowledgeApi.vote(i),
    onSuccess: refresh,
  });
}

export function useAddFiles() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (i: FilesAddInput) => knowledgeApi.addFiles(i),
    onSuccess: refresh,
  });
}

export function useRemoveFile() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => knowledgeApi.removeFile({ id }),
    onSuccess: refresh,
  });
}
