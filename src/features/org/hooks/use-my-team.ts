'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { orgApi } from '../api/org.api';
import { orgKeys } from '../constants/org.constants';
import type { TeamScope } from '../enums/org.enums';

export function useMyTeam(scope: TeamScope) {
  return useQuery({
    queryKey: orgKeys.myTeam(scope),
    queryFn: () => orgApi.getMyTeam(scope),
    placeholderData: keepPreviousData,
  });
}
