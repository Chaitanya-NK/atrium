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
  timesheet: '/timesheet',
  timesheetReport: '/timesheet/report',
  teamAttendance: '/attendance/team',
  attendanceReport: '/attendance/report',
  orgChart: '/org',
  /** The org chart opened at one person. Keep in step with ORG_PERSON_PARAM. */
  orgChartAt: (employeeId: string) => `/org?person=${employeeId}`,
  myTeam: '/team',
  teams: '/teams',
  team: (id: string) => `/teams/${id}`,
  projects: '/projects',
  myProjects: '/projects/mine',
  allocation: '/projects/allocation',
  project: (id: string) => `/projects/${id}`,
  help: '/help',
  helpQueue: '/help/queue',
  helpReport: '/help/report',
  ticket: (id: string) => `/help/${id}`,
  assets: '/assets',
  myAssets: '/assets/mine',
  /** Your ID, contract, letters and tax forms. */
  myDocuments: '/documents',
  asset: (id: string) => `/assets/${id}`,
  /** The printable handover form for one person (its own page, without the sidebar). */
  assetHandover: (employeeId: string) => `/handover/${employeeId}`,
  onboarding: '/onboarding',
  /** A joiner's own page: to-dos before day 1, their people, their first weeks. */
  welcome: '/welcome',
  /** HR's page for one joiner's checklist. */
  onboardingPerson: (id: string) => `/onboarding/${id}`,
  onboardingTemplates: '/onboarding/templates',
  moment: (id: string) => `/moments/${id}`,
  /** Opens the Moments composer in kudos mode for this person. Keep in step with MOMENT_PARAMS. */
  giveKudos: (employeeId: string) => `/moments?compose=kudos&to=${employeeId}`,
  editProfile: '/me/profile',
} as const;
