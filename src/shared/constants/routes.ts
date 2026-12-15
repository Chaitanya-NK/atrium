export const ROUTES = {
  root: '/',
  login: '/login',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  /** Starts "Continue with Google" (a route handler, so a plain link, not router navigation). */
  googleSignIn: '/api/auth/google',
  dashboard: '/home',
  leaves: '/leaves',
  holidays: '/holidays',
  people: '/people',
  moments: '/moments',
  roles: '/admin/roles',
  person: (id: string) => `/people/${id}`,
  approvals: '/leaves/approvals',
  moment: (id: string) => `/moments/${id}`,
  /** Opens the Moments composer in kudos mode for this person. Keep in step with MOMENT_PARAMS. */
  giveKudos: (employeeId: string) => `/moments?compose=kudos&to=${employeeId}`,
  editProfile: '/me/profile',
} as const;
