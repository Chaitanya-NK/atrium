'use client';

import { useQuery } from '@tanstack/react-query';
import { peopleApi } from '../api/people.api';
import { peopleKeys } from '../constants/people.constants';

export function useProfile(employeeId: string) {
  return useQuery({
    queryKey: peopleKeys.profile(employeeId),
    queryFn: () => peopleApi.getProfile(employeeId),
  });
}
