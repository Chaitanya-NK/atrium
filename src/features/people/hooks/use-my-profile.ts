'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { peopleApi } from '../api/people.api';
import { peopleKeys } from '../constants/people.constants';
import type { EditProfileInput } from '../schemas/people.schema';
import { updateMyProfileAction } from '../server/people.actions';

export function useMyProfile() {
  return useQuery({ queryKey: peopleKeys.mine(), queryFn: peopleApi.getMine });
}

export function useProfileAbout(employeeId: string) {
  return useQuery({
    queryKey: peopleKeys.about(employeeId),
    queryFn: () => peopleApi.getAbout(employeeId),
  });
}

/** Returns the action result: the form shows the specific rule that failed. */
export function useUpdateMyProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: EditProfileInput) => updateMyProfileAction(input),
    onSuccess: (result) => {
      if (!result.ok) return;
      void queryClient.invalidateQueries({ queryKey: peopleKeys.mine() });
      void queryClient.invalidateQueries({ queryKey: peopleKeys.abouts() });
    },
  });
}
