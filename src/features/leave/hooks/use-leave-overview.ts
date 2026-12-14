'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { leaveApi } from '../api/leave.api';
import { leaveKeys } from '../constants/leave.constants';

export function useLeaveOverview(year: number) {
  return useQuery({
    queryKey: leaveKeys.overview(year),
    queryFn: () => leaveApi.getOverview(year),
    placeholderData: keepPreviousData,
  });
}
