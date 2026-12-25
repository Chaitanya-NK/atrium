import { httpClient } from '@/shared/lib/http-client';
import { TIMESHEETS_ENDPOINTS } from '../constants/timesheets.constants';
import {
  ApprovalsSchema,
  MissingListSchema,
  MyWeeksSchema,
  ProjectHoursSchema,
  ReportSchema,
  WeekSchema,
} from '../schemas/timesheets.schema';
import {
  decideTimesheetAction,
  reopenTimesheetAction,
  saveWeekAction,
  submitWeekAction,
} from '../server/timesheets.actions';

export const timesheetsApi = {
  week: (weekStart: string) =>
    httpClient.get(TIMESHEETS_ENDPOINTS.week, { week: weekStart }, WeekSchema),
  mine: () => httpClient.get(TIMESHEETS_ENDPOINTS.mine, {}, MyWeeksSchema),
  approvals: () => httpClient.get(TIMESHEETS_ENDPOINTS.approvals, {}, ApprovalsSchema),
  missing: (weekStart: string) =>
    httpClient.get(TIMESHEETS_ENDPOINTS.missing, { week: weekStart }, MissingListSchema),
  project: (id: string, from: string, to: string) =>
    httpClient.get(TIMESHEETS_ENDPOINTS.project(id), { from, to }, ProjectHoursSchema),
  report: (month: string) => httpClient.get(TIMESHEETS_ENDPOINTS.report, { month }, ReportSchema),
  reopen: reopenTimesheetAction,
  save: saveWeekAction,
  submit: submitWeekAction,
  decide: decideTimesheetAction,
};
