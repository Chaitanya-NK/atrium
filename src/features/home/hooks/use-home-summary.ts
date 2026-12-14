'use client';

import { useQuery } from '@tanstack/react-query';
import { homeApi } from '../api/home.api';
import { homeKeys } from '../constants/home.constants';

export function useHomeSummary() {
  return useQuery({ queryKey: homeKeys.summary(), queryFn: homeApi.getSummary });
}
