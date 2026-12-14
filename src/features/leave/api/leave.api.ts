import { httpClient } from '@/shared/lib/http-client';
import { LEAVE_ENDPOINTS } from '../constants/leave.constants';
import { LeaveOverviewSchema } from '../schemas/leave.schema';
import { applyLeaveAction } from '../server/leave.actions';

export const leaveApi = {
  getOverview: (year: number) =>
    httpClient.get(LEAVE_ENDPOINTS.overview, { year }, LeaveOverviewSchema),
  apply: applyLeaveAction,
};
