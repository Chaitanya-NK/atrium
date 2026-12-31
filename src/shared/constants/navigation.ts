import { RoleKey } from '@/shared/enums/role-key.enum';
import { ROUTES } from './routes';

export type NavSection = 'workspace' | 'me' | 'manage' | 'admin';
export type NavKey =
  | 'home'
  | 'people'
  | 'orgChart'
  | 'teams'
  | 'projects'
  | 'myProjects'
  | 'timesheet'
  | 'timesheetReport'
  | 'myAssets'
  | 'myDocuments'
  | 'leaving'
  | 'help'
  | 'helpQueue'
  | 'concernsManage'
  | 'helpReport'
  | 'exitInsights'
  | 'assets'
  | 'onboarding'
  | 'allocation'
  | 'moments'
  | 'announcements'
  | 'events'
  | 'surveys'
  | 'knowledge'
  | 'booking'
  | 'policies'
  | 'profile'
  | 'notifications'
  | 'settings'
  | 'concerns'
  | 'attendance'
  | 'leaves'
  | 'teamCalendar'
  | 'holidays'
  | 'myTeam'
  | 'teamAttendance'
  | 'approvals'
  | 'attendanceReport'
  | 'employees'
  | 'roles';

export interface NavItem {
  key: NavKey;
  href: string;
  section: NavSection;
  /** Empty means every signed-in user. */
  roles: readonly RoleKey[];
  /** Shown only while this is true for the user (worked out on the server). */
  when?: NavFlag;
}

/** Conditions on the user, beyond their roles. */
export type NavFlag = 'leaving';

export const NAV_SECTIONS: readonly NavSection[] = ['workspace', 'me', 'manage', 'admin'];

export const NAV_ITEMS: readonly NavItem[] = [
  { key: 'home', href: ROUTES.dashboard, section: 'workspace', roles: [] },
  { key: 'people', href: ROUTES.people, section: 'workspace', roles: [] },
  { key: 'orgChart', href: ROUTES.orgChart, section: 'workspace', roles: [] },
  { key: 'teams', href: ROUTES.teams, section: 'workspace', roles: [] },
  { key: 'projects', href: ROUTES.projects, section: 'workspace', roles: [] },
  { key: 'moments', href: ROUTES.moments, section: 'workspace', roles: [] },
  { key: 'announcements', href: ROUTES.announcements, section: 'workspace', roles: [] },
  { key: 'events', href: ROUTES.events, section: 'workspace', roles: [] },
  { key: 'surveys', href: ROUTES.surveys, section: 'workspace', roles: [] },
  { key: 'knowledge', href: ROUTES.knowledge, section: 'workspace', roles: [] },
  { key: 'booking', href: ROUTES.booking, section: 'workspace', roles: [] },
  { key: 'policies', href: ROUTES.policies, section: 'workspace', roles: [] },
  { key: 'profile', href: ROUTES.editProfile, section: 'me', roles: [] },
  { key: 'notifications', href: ROUTES.notifications, section: 'me', roles: [] },
  { key: 'attendance', href: ROUTES.attendance, section: 'me', roles: [] },
  { key: 'myProjects', href: ROUTES.myProjects, section: 'me', roles: [] },
  { key: 'timesheet', href: ROUTES.timesheet, section: 'me', roles: [] },
  { key: 'myAssets', href: ROUTES.myAssets, section: 'me', roles: [] },
  { key: 'myDocuments', href: ROUTES.myDocuments, section: 'me', roles: [] },
  { key: 'leaving', href: ROUTES.leaving, section: 'me', roles: [], when: 'leaving' },
  { key: 'help', href: ROUTES.help, section: 'me', roles: [] },
  { key: 'leaves', href: ROUTES.leaves, section: 'me', roles: [] },
  { key: 'teamCalendar', href: ROUTES.teamCalendar, section: 'me', roles: [] },
  { key: 'holidays', href: ROUTES.holidays, section: 'me', roles: [] },
  { key: 'concerns', href: ROUTES.concerns, section: 'me', roles: [] },
  { key: 'settings', href: ROUTES.settings, section: 'me', roles: [] },
  { key: 'myTeam', href: ROUTES.myTeam, section: 'manage', roles: [RoleKey.Manager] },
  {
    key: 'teamAttendance',
    href: ROUTES.teamAttendance,
    section: 'manage',
    roles: [RoleKey.Manager],
  },
  {
    key: 'allocation',
    href: ROUTES.allocation,
    section: 'manage',
    roles: [RoleKey.Manager, RoleKey.Hr, RoleKey.Ceo],
  },
  {
    key: 'assets',
    href: ROUTES.assets,
    section: 'manage',
    roles: [RoleKey.It, RoleKey.Hr, RoleKey.Ceo, RoleKey.Manager, RoleKey.Admin],
  },
  {
    key: 'onboarding',
    href: ROUTES.onboarding,
    section: 'manage',
    roles: [RoleKey.Hr, RoleKey.Admin, RoleKey.It, RoleKey.Manager],
  },
  {
    key: 'helpQueue',
    href: ROUTES.helpQueue,
    section: 'manage',
    roles: [RoleKey.It, RoleKey.Hr, RoleKey.Finance, RoleKey.Facilities],
  },
  {
    key: 'concernsManage',
    href: ROUTES.concernsManage,
    section: 'manage',
    roles: [RoleKey.Hr, RoleKey.InternalCommittee, RoleKey.EthicsOfficer, RoleKey.Ceo],
  },
  {
    key: 'approvals',
    href: ROUTES.approvals,
    section: 'manage',
    roles: [RoleKey.Manager, RoleKey.Hr],
  },
  {
    key: 'employees',
    href: ROUTES.employees,
    section: 'manage',
    roles: [RoleKey.Hr, RoleKey.Admin],
  },
  {
    key: 'attendanceReport',
    href: ROUTES.attendanceReport,
    section: 'manage',
    roles: [RoleKey.Hr, RoleKey.Ceo],
  },
  {
    key: 'timesheetReport',
    href: ROUTES.timesheetReport,
    section: 'manage',
    roles: [RoleKey.Hr, RoleKey.Ceo],
  },
  {
    key: 'helpReport',
    href: ROUTES.helpReport,
    section: 'manage',
    roles: [
      RoleKey.Hr,
      RoleKey.Ceo,
      RoleKey.Admin,
      RoleKey.It,
      RoleKey.Finance,
      RoleKey.Facilities,
    ],
  },
  {
    key: 'exitInsights',
    href: ROUTES.exitInsights,
    section: 'manage',
    roles: [RoleKey.Hr, RoleKey.Ceo, RoleKey.Admin],
  },
  { key: 'roles', href: ROUTES.roles, section: 'admin', roles: [RoleKey.Admin, RoleKey.Hr] },
];
