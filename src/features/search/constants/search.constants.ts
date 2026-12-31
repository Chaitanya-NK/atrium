import { RoleKey } from '@/shared/enums/role-key.enum';
import { ROUTES } from '@/shared/constants/routes';

export const SEARCH_ENDPOINTS = {
  people: '/api/v1/search/people',
  records: '/api/v1/search/records',
  suggestions: '/api/v1/search/suggestions',
  recent: '/api/v1/search/recent',
} as const;

export const searchKeys = {
  all: ['search'] as const,
  people: (q: string) => [...searchKeys.all, 'people', q] as const,
  records: (q: string) => [...searchKeys.all, 'records', q] as const,
  suggestions: () => [...searchKeys.all, 'suggestions'] as const,
  recent: () => [...searchKeys.all, 'recent'] as const,
};

/** Typed first, these narrow the search. */
export const PREFIX = { people: '@', actions: '>', records: '#' } as const;

export const PEOPLE_LIMIT = 6;
/** Per kind of record. */
export const RECORDS_PER_KIND = 4;
export const DEBOUNCE_MS = 150;
export const QUERY_MAX = 100;

export type SearchActionKey =
  | 'applyLeave'
  | 'clock'
  | 'fixAttendance'
  | 'timesheet'
  | 'askForHelp'
  | 'requestAsset'
  | 'giveKudos'
  | 'editProfile'
  | 'uploadDocument'
  | 'reviewApprovals'
  | 'approveTimesheets'
  | 'addEmployee';

export interface SearchAction {
  key: SearchActionKey;
  href: string;
  /** Empty: everyone. */
  roles: readonly RoleKey[];
  /** Shown before anything is typed. */
  quick?: boolean;
}

/** Things to do. Each opens the page where it's done; the page checks access again. */
export const SEARCH_ACTIONS: readonly SearchAction[] = [
  { key: 'applyLeave', href: ROUTES.leaves, roles: [], quick: true },
  { key: 'clock', href: ROUTES.attendance, roles: [], quick: true },
  { key: 'fixAttendance', href: ROUTES.attendance, roles: [] },
  { key: 'timesheet', href: ROUTES.timesheet, roles: [], quick: true },
  { key: 'askForHelp', href: ROUTES.help, roles: [], quick: true },
  { key: 'requestAsset', href: ROUTES.myAssets, roles: [] },
  { key: 'giveKudos', href: ROUTES.moments, roles: [] },
  { key: 'editProfile', href: ROUTES.editProfile, roles: [] },
  { key: 'uploadDocument', href: ROUTES.myDocuments, roles: [] },
  { key: 'reviewApprovals', href: ROUTES.approvals, roles: [RoleKey.Manager, RoleKey.Hr] },
  { key: 'approveTimesheets', href: ROUTES.approvals, roles: [RoleKey.Manager] },
  { key: 'addEmployee', href: ROUTES.addEmployee, roles: [RoleKey.Hr, RoleKey.Admin] },
];

export type SearchSettingKey =
  | 'themeDark'
  | 'themeLight'
  | 'themeSystem'
  | 'clock12'
  | 'clock24'
  | 'weekMonday'
  | 'weekSunday'
  | 'notificationChoices'
  | 'password'
  | 'sessions';

export const SEARCH_SETTINGS: readonly SearchSettingKey[] = [
  'themeDark',
  'themeLight',
  'themeSystem',
  'clock12',
  'clock24',
  'weekMonday',
  'weekSunday',
  'notificationChoices',
  'password',
  'sessions',
];

export const RECENT_KINDS = ['person', 'page', 'action', 'setting', 'record'] as const;
export type RecentKind = (typeof RECENT_KINDS)[number];

export const RECORD_KINDS = ['project', 'team', 'ticket', 'asset', 'policy', 'article'] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

export const SUGGESTION_KEYS = [
  'leave_approvals',
  'fix_approvals',
  'timesheet_approvals',
  'missing_clock_out',
  'policies_due',
  'tickets_waiting',
  'onboarding_tasks',
] as const;
export type SuggestionKey = (typeof SUGGESTION_KEYS)[number];

/** Where each suggestion goes. */
export const SUGGESTION_HREF: Record<SuggestionKey, string> = {
  leave_approvals: ROUTES.approvals,
  fix_approvals: ROUTES.approvals,
  timesheet_approvals: ROUTES.approvals,
  missing_clock_out: ROUTES.attendance,
  policies_due: ROUTES.policies,
  tickets_waiting: ROUTES.help,
  onboarding_tasks: ROUTES.onboarding,
};
