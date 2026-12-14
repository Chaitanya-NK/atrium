import 'server-only';
import { createHandler } from '@/server/http/handler';
import { OverviewQuerySchema } from '../schemas/leave.schema';
import { leaveRepository } from './leave.repository';

export const getOverviewHandler = createHandler({
  query: OverviewQuerySchema,
  run: ({ session, query }) => leaveRepository.getOverview(session.userId, query.year),
});

export const getApprovalsHandler = createHandler({
  run: async ({ session }) => ({ approvals: await leaveRepository.listApprovals(session.userId) }),
});
