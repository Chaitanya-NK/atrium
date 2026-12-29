'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value';
import { searchApi } from '../api/search.api';
import { DEBOUNCE_MS, searchKeys } from '../constants/search.constants';
import type { AddRecentInput } from '../schemas/search.schema';

/** People matching what's typed, a moment after typing stops. */
export function usePeopleSearch(text: string, enabled: boolean) {
  const q = useDebouncedValue(text.trim(), DEBOUNCE_MS);
  return useQuery({
    queryKey: searchKeys.people(q),
    queryFn: () => searchApi.people(q),
    enabled: enabled && q.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

/** Projects, teams, tickets, assets and policies matching what's typed. */
export function useRecordSearch(text: string, enabled: boolean) {
  const q = useDebouncedValue(text.trim(), DEBOUNCE_MS);
  return useQuery({
    queryKey: searchKeys.records(q),
    queryFn: () => searchApi.records(q),
    enabled: enabled && q.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

/** What's waiting on you, fresh each time search opens. */
export function useSuggestions(enabled: boolean) {
  return useQuery({
    queryKey: searchKeys.suggestions(),
    queryFn: searchApi.suggestions,
    enabled,
    staleTime: 0,
  });
}

export function useRecent(enabled: boolean) {
  return useQuery({ queryKey: searchKeys.recent(), queryFn: searchApi.recent, enabled });
}

export function useAddRecent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AddRecentInput) => searchApi.addRecent(input),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: searchKeys.recent() }),
  });
}
