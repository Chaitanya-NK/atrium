export const ROUTES = {
  root: '/',
  login: '/login',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  /** Where an invite email's link lands: the new joiner sets up sign-in here. */
  acceptInvite: '/accept-invite',
  /** Starts "Continue with Google" (a route handler, so a plain link, not router navigation). */
  googleSignIn: '/api/auth/google',
  dashboard: '/home',
  leaves: '/leaves',
  holidays: '/holidays',
  people: '/people',
  moments: '/moments',
  roles: '/admin/roles',
  employees: '/employees',
  addEmployee: '/employees/new',
  /** HR's page for one person: job details, account, reports. */
  employee: (id: string) => `/employees/${id}`,
  person: (id: string) => `/people/${id}`,
  approvals: '/leaves/approvals',
  teamCalendar: '/leaves/team',
  attendance: '/attendance',
  teamAttendance: '/attendance/team',
  attendanceReport: '/attendance/report',
  orgChart: '/org',
  /** The org chart opened at one person. Keep in step with ORG_PERSON_PARAM. */
  orgChartAt: (employeeId: string) => `/org?person=${employeeId}`,
  myTeam: '/team',
  teams: '/teams',
  team: (id: string) => `/teams/${id}`,
  projects: '/projects',
  project: (id: string) => `/projects/${id}`,
  moment: (id: string) => `/moments/${id}`,
  /** Opens the Moments composer in kudos mode for this person. Keep in step with MOMENT_PARAMS. */
  giveKudos: (employeeId: string) => `/moments?compose=kudos&to=${employeeId}`,
  editProfile: '/me/profile',
} as const;
