import 'server-only';
import { createHandler } from '@/server/http/handler';
import {
  ProjectHoursParamsSchema,
  ProjectHoursQuerySchema,
  ReportQuerySchema,
  WeekQuerySchema,
} from '../schemas/timesheets.schema';
import { timesheetsRepository } from './timesheets.repository';

export const getWeekHandler = createHandler({
  query: WeekQuerySchema,
  run: ({ session, query }) => timesheetsRepository.week(session.userId, query.week),
});

export const myWeeksHandler = createHandler({
  run: async ({ session }) => ({ weeks: await timesheetsRepository.myWeeks(session.userId) }),
});

export const approvalsHandler = createHandler({
  run: async ({ session }) => ({
    approvals: await timesheetsRepository.approvals(session.userId),
  }),
});

export const missingHandler = createHandler({
  query: WeekQuerySchema,
  run: async ({ session, query }) => ({
    people: await timesheetsRepository.missing(session.userId, query.week),
  }),
});

export const projectHoursHandler = createHandler({
  params: ProjectHoursParamsSchema,
  query: ProjectHoursQuerySchema,
  run: ({ session, params, query }) =>
    timesheetsRepository.projectHours(session.userId, params.id, query.from, query.to),
});

export const reportHandler = createHandler({
  query: ReportQuerySchema,
  run: ({ session, query }) => timesheetsRepository.report(session.userId, query.month),
});
