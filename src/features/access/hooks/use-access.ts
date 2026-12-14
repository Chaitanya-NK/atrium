'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { accessApi } from '../api/access.api';
import { accessKeys } from '../constants/access.constants';
import type { SetRolesInput } from '../schemas/access.schema';
import { setRolesAction } from '../server/access.actions';

export function useAccessPeople(search: string) {
  return useQuery({
    queryKey: accessKeys.people(search),
    queryFn: () => accessApi.getPeople(search),
    placeholderData: keepPreviousData,
  });
}

export function useAccessOverview() {
  return useQuery({ queryKey: accessKeys.overview(), queryFn: accessApi.getOverview });
}

/** Returns the action result as-is: the dialog shows the specific rule that was broken. */
export function useSetRoles() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SetRolesInput) => setRolesAction(input),
    onSuccess: (result) => {
      if (result.ok) void queryClient.invalidateQueries({ queryKey: accessKeys.all });
    },
  });
}
