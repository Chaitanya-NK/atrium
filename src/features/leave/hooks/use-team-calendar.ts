'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { leaveApi } from '../api/leave.api';
import { leaveKeys } from '../constants/leave.constants';

/** departmentId '' = the viewer's own team. */
export function useTeamCalendar(month: string, departmentId: string) {
  return useQuery({
    queryKey: leaveKeys.teamCalendar(month, departmentId),
    queryFn: () => leaveApi.getTeamCalendar(month, departmentId),
    placeholderData: keepPreviousData,
  });
}
