import { httpClient } from '@/shared/lib/http-client';
import { ATTENDANCE_ENDPOINTS } from '../constants/attendance.constants';
import {
  AttendanceMonthSchema,
  AttendanceTodaySchema,
  AttendanceReportSchema,
  FixApprovalsSchema,
  MyFixesSchema,
  TeamMonthSchema,
  TeamTodaySchema,
} from '../schemas/attendance.schema';
import {
  cancelFixAction,
  clockInAction,
  clockOutAction,
  decideFixAction,
  requestFixAction,
} from '../server/attendance.actions';

export const attendanceApi = {
  today: () => httpClient.get(ATTENDANCE_ENDPOINTS.today, {}, AttendanceTodaySchema),
  month: (month: string) =>
    httpClient.get(ATTENDANCE_ENDPOINTS.month, { month }, AttendanceMonthSchema),
  myFixes: () => httpClient.get(ATTENDANCE_ENDPOINTS.fixes, {}, MyFixesSchema),
  approvals: () => httpClient.get(ATTENDANCE_ENDPOINTS.approvals, {}, FixApprovalsSchema),
  teamToday: () => httpClient.get(ATTENDANCE_ENDPOINTS.teamToday, {}, TeamTodaySchema),
  teamMonth: (month: string) =>
    httpClient.get(ATTENDANCE_ENDPOINTS.teamMonth, { month }, TeamMonthSchema),
  report: (month: string, department: string) =>
    httpClient.get(ATTENDANCE_ENDPOINTS.report, { month, department }, AttendanceReportSchema),
  clockIn: clockInAction,
  clockOut: clockOutAction,
  requestFix: requestFixAction,
  cancelFix: cancelFixAction,
  decideFix: decideFixAction,
};
