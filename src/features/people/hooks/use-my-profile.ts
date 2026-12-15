'use client';

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { peopleApi } from '../api/people.api';
import { peopleKeys } from '../constants/people.constants';
import type {
  ProfileMomentsCursor,
  SectionInput,
  SetAskMeAboutInput,
  SetSkillsInput,
} from '../schemas/people.schema';
import {
  setMyAskMeAboutAction,
  setMySkillsAction,
  updateProfileSectionAction,
} from '../server/people.actions';
import { useState } from 'react';
import { SaveError, toSaveError } from '../utils/profile.utils';

export function useMyProfile() {
  return useQuery({ queryKey: peopleKeys.mine(), queryFn: peopleApi.getMine });
}

export function useProfileDetails(employeeId: string) {
  return useQuery({
    queryKey: peopleKeys.details(employeeId),
    queryFn: () => peopleApi.getDetails(employeeId),
  });
}

/** Manager, reports, this week and recent moments: everything around the profile's own fields. */
export function useProfileOverview(employeeId: string) {
  return useQuery({
    queryKey: peopleKeys.overview(employeeId),
    queryFn: () => peopleApi.getOverview(employeeId),
  });
}

/** The Activity tab's moments, a page at a time. Only fetched once the tab is open. */
export function useProfileMoments(employeeId: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: peopleKeys.moments(employeeId),
    queryFn: ({ pageParam }) => peopleApi.getMoments(employeeId, pageParam),
    initialPageParam: null as ProfileMomentsCursor | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled,
  });
}

export function useProfileHistory(employeeId: string, enabled: boolean) {
  return useQuery({
    queryKey: peopleKeys.history(employeeId),
    queryFn: () => peopleApi.getHistory(employeeId),
    enabled,
  });
}

export function useSkillSearch(q: string) {
  return useQuery({
    queryKey: peopleKeys.skillSearch(q),
    queryFn: () => peopleApi.searchSkills(q),
    placeholderData: keepPreviousData,
  });
}

/** After any save: refresh this profile and its history. */
function useRefreshProfile(employeeId: string) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: peopleKeys.details(employeeId) });
    void queryClient.invalidateQueries({ queryKey: peopleKeys.history(employeeId) });
  };
}

/** Each returns the action result: the card shows the specific rule that failed. */
export function useUpdateProfileSection(employeeId: string) {
  const refresh = useRefreshProfile(employeeId);
  return useMutation({
    mutationFn: (input: SectionInput) => updateProfileSectionAction(input),
    onSuccess: (result) => result.ok && refresh(),
  });
}

export function useSetMySkills(employeeId: string) {
  const refresh = useRefreshProfile(employeeId);
  return useMutation({
    mutationFn: (input: SetSkillsInput) => setMySkillsAction(input),
    onSuccess: (result) => result.ok && refresh(),
  });
}

export function useSetMyAskMeAbout(employeeId: string) {
  const refresh = useRefreshProfile(employeeId);
  return useMutation({
    mutationFn: (input: SetAskMeAboutInput) => setMyAskMeAboutAction(input),
    onSuccess: (result) => result.ok && refresh(),
  });
}

/** Save one section, and remember the outcome for the form to show. */
export function useSectionSaver(employeeId: string) {
  const mutation = useUpdateProfileSection(employeeId);
  const [error, setError] = useState<SaveError | null>(null);
  const [saved, setSaved] = useState(false);

  function save(input: SectionInput, onSaved?: () => void) {
    setError(null);
    setSaved(false);
    mutation.mutate(input, {
      onSuccess: (result) => {
        if (result.ok) {
          setSaved(true);
          onSaved?.();
        } else {
          setError(toSaveError(result.code));
        }
      },
      onError: () => setError('generic'),
    });
  }

  return { save, error, saved, isPending: mutation.isPending };
}
