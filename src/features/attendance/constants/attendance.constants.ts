import { RoleKey } from '@/shared/enums/role-key.enum';
import { DayKind } from '../enums/attendance.enums';

export const ATTENDANCE_ENDPOINTS = {
  today: '/api/v1/attendance/today',
  month: '/api/v1/attendance/month',
  fixes: '/api/v1/attendance/fixes',
  approvals: '/api/v1/attendance/fixes/approvals',
  teamToday: '/api/v1/attendance/team/today',
  teamMonth: '/api/v1/attendance/team/month',
  report: '/api/v1/attendance/report',
} as const;

export const attendanceKeys = {
  all: ['attendance'] as const,
  today: () => [...attendanceKeys.all, 'today'] as const,
  month: (month: string) => [...attendanceKeys.all, 'month', month] as const,
  fixes: () => [...attendanceKeys.all, 'fixes'] as const,
  approvals: () => [...attendanceKeys.all, 'approvals'] as const,
  teamToday: () => [...attendanceKeys.all, 'team', 'today'] as const,
  teamMonth: (month: string) => [...attendanceKeys.all, 'team', 'month', month] as const,
  report: (month: string, department: string) =>
    [...attendanceKeys.all, 'report', month, department] as const,
};

/** How far back a day can be fixed. Keep in step with att_fix_window_days() in SQL. */
export const FIX_WINDOW_DAYS = 60;
export const FIX_REASON_MAX = 300;
export const FIX_NOTE_MAX = 300;

export const CLOCK_RULES = [
  'not_an_employee',
  'already_clocked_in',
  'already_clocked_out',
  'not_clocked_in',
] as const;
export const REQUEST_FIX_RULES = [
  'not_an_employee',
  'day_in_future',
  'too_old',
  'before_joining',
  'times_invalid',
  'times_in_future',
  'reason_required',
  'already_pending',
] as const;
export const CANCEL_FIX_RULES = ['not_found', 'already_decided'] as const;
export const DECIDE_FIX_RULES = [
  'not_found',
  'own_request',
  'already_decided',
  'note_required',
] as const;

/** Kinetic colour tokens for each kind of day: the chip on the calendar and the legend dot. */
export const DAY_KIND_CLASS: Partial<Record<DayKind, { chip: string; dot: string }>> = {
  [DayKind.Worked]: { chip: 'bg-success-soft text-success', dot: 'bg-success' },
  [DayKind.Open]: { chip: 'bg-accent-soft text-accent-soft-foreground', dot: 'bg-accent' },
  [DayKind.Missing]: { chip: 'bg-danger-soft text-danger', dot: 'bg-danger' },
  [DayKind.Leave]: { chip: 'bg-warning-soft text-warning', dot: 'bg-warning' },
  [DayKind.Holiday]: { chip: 'bg-surface-raised text-muted', dot: 'bg-subtle' },
  [DayKind.Absent]: { chip: 'border-border-strong text-muted border', dot: 'bg-border-strong' },
};

/** Remote days get their own colour on the calendar. */
export const REMOTE_CLASS = { chip: 'bg-info-soft text-info', dot: 'bg-info' } as const;

/** Days a person can ask to fix: a missed clock-out, or a working day with nothing. */
export const FIXABLE_KINDS: readonly DayKind[] = [DayKind.Missing, DayKind.Absent, DayKind.Worked];

/** Who sees the monthly report. A friendly gate: the real one is attendance.read (all) in SQL. */
export const ATTENDANCE_REPORT_ROLES: readonly RoleKey[] = [RoleKey.Hr, RoleKey.Ceo];
