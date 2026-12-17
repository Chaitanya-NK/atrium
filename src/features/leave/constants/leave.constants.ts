import { LeaveRequestStatus } from '../enums/leave.enums';

export const UPCOMING_HOLIDAYS_LIMIT = 6;
export const LEAVE_YEAR_MIN = 2000;
export const LEAVE_YEAR_MAX = 2100;

export const LEAVE_ENDPOINTS = {
  overview: '/api/v1/leaves/overview',
  approvals: '/api/v1/leaves/approvals',
  teamCalendar: '/api/v1/leaves/team-calendar',
} as const;

export const leaveKeys = {
  all: ['leave'] as const,
  overview: (year: number) => [...leaveKeys.all, 'overview', year] as const,
  approvals: () => [...leaveKeys.all, 'approvals'] as const,
  teamCalendar: (month: string, departmentId: string) =>
    [...leaveKeys.all, 'team-calendar', month, departmentId] as const,
};

/** The team calendar's colours that aren't a leave type's own. */
export const TEAM_CALENDAR_COLORS = {
  holiday: '#c6f432',
} as const;

/** Kinetic colour tokens for each request status. */
export const LEAVE_STATUS_STYLES: Record<LeaveRequestStatus, string> = {
  [LeaveRequestStatus.Pending]: 'bg-warning-soft text-warning',
  [LeaveRequestStatus.Approved]: 'bg-success-soft text-success',
  [LeaveRequestStatus.Rejected]: 'bg-danger-soft text-danger',
  [LeaveRequestStatus.Cancelled]: 'bg-surface-raised text-muted',
};

export const LEAVE_REASON_MIN = 3;
export const LEAVE_REASON_MAX = 500;

/** Codes leave_apply can raise. Keep in sync with the SQL. */
export const LEAVE_APPLY_RULES = [
  'unknown_type',
  'invalid_dates',
  'in_the_past',
  'cross_year',
  'no_working_days',
  'overlap',
  'insufficient_balance',
] as const;
export type LeaveApplyRule = (typeof LEAVE_APPLY_RULES)[number];

export const LEAVE_NOTE_MAX = 300;

export const LEAVE_DECISIONS = ['approve', 'reject'] as const;
export type LeaveDecision = (typeof LEAVE_DECISIONS)[number];

/** Codes leave_decide can raise. Keep in sync with the SQL. */
export const LEAVE_DECIDE_RULES = [
  'not_found',
  'own_request',
  'already_decided',
  'note_required',
  'insufficient_balance',
] as const;
