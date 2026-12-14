'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { leaveApi } from '../api/leave.api';
import { leaveKeys } from '../constants/leave.constants';

export function useApplyLeave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: leaveApi.apply,
    onSuccess: async (result) => {
      if (result.ok) await queryClient.invalidateQueries({ queryKey: leaveKeys.all });
    },
  });
}
