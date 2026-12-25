import { httpClient } from '@/shared/lib/http-client';
import { TIMESHEETS_ENDPOINTS } from '../constants/timesheets.constants';
import {
  ApprovalsSchema,
  MissingListSchema,
  MyWeeksSchema,
  WeekSchema,
} from '../schemas/timesheets.schema';
import {
  decideTimesheetAction,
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
  save: saveWeekAction,
  submit: submitWeekAction,
  decide: decideTimesheetAction,
};
