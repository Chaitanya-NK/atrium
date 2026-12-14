'use client';

import { useQuery } from '@tanstack/react-query';
import { peopleApi } from '../api/people.api';
import { peopleKeys } from '../constants/people.constants';

const PEOPLE_OPTIONS_STALE_MS = 5 * 60 * 1000;

export function usePeopleOptions() {
  return useQuery({
    queryKey: peopleKeys.options(),
    queryFn: peopleApi.getOptions,
    staleTime: PEOPLE_OPTIONS_STALE_MS,
  });
}
