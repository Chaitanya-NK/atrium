import { z } from 'zod';
import { httpClient } from '@/shared/lib/http-client';
import { ACCESS_ENDPOINTS } from '../constants/access.constants';
import { AccessOverviewSchema, AccessPersonSchema } from '../schemas/access.schema';

export const accessApi = {
  getPeople: (search: string) =>
    httpClient.get(ACCESS_ENDPOINTS.people, search ? { search } : {}, z.array(AccessPersonSchema)),
  getOverview: () => httpClient.get(ACCESS_ENDPOINTS.overview, {}, AccessOverviewSchema),
};
