import { LeaveRequestStatus } from '../enums/leave.enums';

export const UPCOMING_HOLIDAYS_LIMIT = 6;
export const LEAVE_YEAR_MIN = 2000;
export const LEAVE_YEAR_MAX = 2100;

export const LEAVE_ENDPOINTS = {
  overview: '/api/v1/leaves/overview',
} as const;

export const leaveKeys = {
  all: ['leave'] as const,
  overview: (year: number) => [...leaveKeys.all, 'overview', year] as const,
};

/** Kinetic colour tokens for each request status. */
export const LEAVE_STATUS_STYLES: Record<LeaveRequestStatus, string> = {
  [LeaveRequestStatus.Pending]: 'bg-warning-soft text-warning',
  [LeaveRequestStatus.Approved]: 'bg-success-soft text-success',
  [LeaveRequestStatus.Rejected]: 'bg-danger-soft text-danger',
  [LeaveRequestStatus.Cancelled]: 'bg-surface-raised text-muted',
};
