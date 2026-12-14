import { httpClient } from '@/shared/lib/http-client';
import { HOME_ENDPOINTS } from '../constants/home.constants';
import { HomeSummarySchema } from '../schemas/home.schema';

export const homeApi = {
  getSummary: () => httpClient.get(HOME_ENDPOINTS.summary, {}, HomeSummarySchema),
};
