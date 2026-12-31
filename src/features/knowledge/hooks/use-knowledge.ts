'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value';
import { knowledgeApi } from '../api/knowledge.api';
import {
  knowledgeKeys,
  SEARCH_DEBOUNCE_MS,
  SEARCH_MAX,
  SUGGEST_DEBOUNCE_MS,
  SUGGEST_TEXT_MAX,
  type KbSpace,
} from '../constants/knowledge.constants';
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

/** Searches as the person types, after a short pause. */
export function useKbSearch(text: string) {
  const q = useDebouncedValue(text.trim().slice(0, SEARCH_MAX), SEARCH_DEBOUNCE_MS);
  return {
    query: q,
    ...useQuery({
      queryKey: knowledgeKeys.search(q),
      queryFn: () => knowledgeApi.search(q),
      enabled: q.length > 0,
      placeholderData: keepPreviousData,
      staleTime: 30_000,
    }),
  };
}

/** Articles that might answer a ticket, from what's been typed so far. */
export function useKbSuggestions(team: KbSpace, text: string) {
  const t = useDebouncedValue(text.trim().slice(0, SUGGEST_TEXT_MAX), SUGGEST_DEBOUNCE_MS);
  return useQuery({
    queryKey: knowledgeKeys.suggest(team, t),
    queryFn: () => knowledgeApi.suggest(team, t),
    enabled: t.length >= 4,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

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
