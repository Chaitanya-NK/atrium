'use client';

import { useQuery } from '@tanstack/react-query';
import { momentsApi } from '../api/moments.api';
import { momentKeys } from '../constants/moments.constants';

export function useMomentRail() {
  return useQuery({ queryKey: momentKeys.rail(), queryFn: momentsApi.getRail });
}

export function useCompanyValues() {
  return useQuery({
    queryKey: momentKeys.values(),
    queryFn: momentsApi.getValues,
    staleTime: Infinity,
  });
}
