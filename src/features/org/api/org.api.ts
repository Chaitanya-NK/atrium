import { httpClient } from '@/shared/lib/http-client';
import { ORG_ENDPOINTS } from '../constants/org.constants';
import type { TeamScope } from '../enums/org.enums';
import { MyTeamSchema, OrgChartSchema } from '../schemas/org.schema';

export const orgApi = {
  getChart: () => httpClient.get(ORG_ENDPOINTS.chart, {}, OrgChartSchema),
  getMyTeam: (scope: TeamScope) => httpClient.get(ORG_ENDPOINTS.myTeam, { scope }, MyTeamSchema),
};
