import { z } from 'zod';
import { httpClient } from '@/shared/lib/http-client';
import { LEAVE_ENDPOINTS } from '../constants/leave.constants';
import { ApprovalSchema, LeaveOverviewSchema } from '../schemas/leave.schema';
import { applyLeaveAction, decideLeaveAction } from '../server/leave.actions';

const ApprovalsResponseSchema = z.object({ approvals: z.array(ApprovalSchema) });

export const leaveApi = {
  getOverview: (year: number) =>
    httpClient.get(LEAVE_ENDPOINTS.overview, { year }, LeaveOverviewSchema),
  getApprovals: () => httpClient.get(LEAVE_ENDPOINTS.approvals, {}, ApprovalsResponseSchema),
  apply: applyLeaveAction,
  decide: decideLeaveAction,
};
