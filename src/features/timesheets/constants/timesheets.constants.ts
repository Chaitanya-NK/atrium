import { RoleKey } from '@/shared/enums/role-key.enum';
import { DayKind } from '../enums/timesheets.enums';

/** Who sees the Timesheet report. The real gate is timesheet.report in SQL. */
export const TIMESHEET_REPORT_ROLES: readonly RoleKey[] = [RoleKey.Hr, RoleKey.Ceo];
/** Who can reopen a week from the report (timesheet.manage). */
export const TIMESHEET_REOPEN_ROLES: readonly RoleKey[] = [RoleKey.Hr];

/** Hours go in half-hour steps, up to a whole day. Keep in step with ts_week_save. */
export const HOURS_STEP = 0.5;
export const DAY_MAX_HOURS = 24;

/** How many past weeks "Recent weeks" shows. */
export const RECENT_WEEKS = 6;

/** A manager's note when sending a week back. */
export const RETURN_NOTE_MAX = 500;

/** Saving waits this long after the last change, so typing doesn't save every keystroke. */
export const SAVE_DELAY_MS = 800;

/** Days that can't hold hours: they're filled in for the person. */
export const CLOSED_DAYS: readonly DayKind[] = [DayKind.Holiday, DayKind.Leave, DayKind.None];

export const TIMESHEETS_ENDPOINTS = {
  week: '/api/v1/timesheets/week',
  mine: '/api/v1/timesheets/mine',
  approvals: '/api/v1/timesheets/approvals',
  missing: '/api/v1/timesheets/missing',
  project: (id: string) => `/api/v1/timesheets/project/${id}`,
  report: '/api/v1/timesheets/report',
} as const;

export const timesheetKeys = {
  all: ['timesheets'] as const,
  week: (weekStart: string) => [...timesheetKeys.all, 'week', weekStart] as const,
  mine: () => [...timesheetKeys.all, 'mine'] as const,
  approvals: () => [...timesheetKeys.all, 'approvals'] as const,
  missing: (weekStart: string) => [...timesheetKeys.all, 'missing', weekStart] as const,
  project: (id: string, from: string, to: string) =>
    [...timesheetKeys.all, 'project', id, from, to] as const,
  report: (month: string) => [...timesheetKeys.all, 'report', month] as const,
};

/** Codes ts_week_save can raise. Keep in sync with the SQL. */
export const SAVE_WEEK_RULES = [
  'not_employee',
  'week_invalid',
  'week_future',
  'week_locked',
  'entries_invalid',
  'day_outside_week',
  'hours_invalid',
  'day_over_24',
  'day_not_open',
  'project_not_yours',
  'bucket_invalid',
] as const;

export const SUBMIT_WEEK_RULES = ['week_empty', 'week_locked'] as const;

export const DECIDE_RULES = [
  'not_found',
  'own_timesheet',
  'not_submitted',
  'note_required',
  'note_too_long',
] as const;

export const REOPEN_RULES = ['not_found', 'not_submitted', 'note_required'] as const;
