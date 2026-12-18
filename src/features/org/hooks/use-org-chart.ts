'use client';

import { useQuery } from '@tanstack/react-query';
import { orgApi } from '../api/org.api';
import { orgKeys } from '../constants/org.constants';

export function useOrgChart() {
  return useQuery({ queryKey: orgKeys.chart(), queryFn: orgApi.getChart });
}
