'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { peopleApi } from '../api/people.api';
import { peopleKeys } from '../constants/people.constants';

export function useDirectory(search: string, page: number) {
  return useQuery({
    queryKey: peopleKeys.directory(search, page),
    queryFn: () => peopleApi.getDirectory({ search, page }),
    placeholderData: keepPreviousData,
  });
}
