'use client';

import { useQuery } from '@tanstack/react-query';
import { leaveApi } from '../api/leave.api';
import { leaveKeys } from '../constants/leave.constants';

export function useApprovals() {
  return useQuery({
    queryKey: leaveKeys.approvals(),
    queryFn: leaveApi.getApprovals,
    select: (data) => data.approvals,
  });
}
