import 'server-only';
import { createHandler } from '@/server/http/handler';
import { MonthQuerySchema, ReportQuerySchema } from '../schemas/attendance.schema';
import { attendanceRepository } from './attendance.repository';

export const getTodayHandler = createHandler({
  run: ({ session }) => attendanceRepository.getToday(session.userId),
});

export const getMonthHandler = createHandler({
  query: MonthQuerySchema,
  run: ({ session, query }) => attendanceRepository.getMonth(session.userId, query.month),
});

export const listMyFixesHandler = createHandler({
  run: async ({ session }) => ({ fixes: await attendanceRepository.listMyFixes(session.userId) }),
});

export const listFixApprovalsHandler = createHandler({
  run: async ({ session }) => ({
    approvals: await attendanceRepository.listApprovals(session.userId),
  }),
});

export const getTeamTodayHandler = createHandler({
  run: async ({ session }) => ({ members: await attendanceRepository.teamToday(session.userId) }),
});

export const getTeamMonthHandler = createHandler({
  query: MonthQuerySchema,
  run: ({ session, query }) => attendanceRepository.teamMonth(session.userId, query.month),
});

export const getReportHandler = createHandler({
  query: ReportQuerySchema,
  run: ({ session, query }) => attendanceRepository.report(session.userId, query),
});
