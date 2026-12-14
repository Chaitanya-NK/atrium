'use client';

import { useQuery } from '@tanstack/react-query';
import { momentsApi } from '../api/moments.api';
import { momentKeys } from '../constants/moments.constants';

export function useComposerOptions() {
  return useQuery({
    queryKey: momentKeys.composer(),
    queryFn: momentsApi.getComposer,
    staleTime: Infinity,
  });
}
