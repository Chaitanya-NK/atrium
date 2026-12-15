export const ROUTES = {
  root: '/',
  login: '/login',
  forgotPassword: '/forgot-password',
  dashboard: '/home',
  leaves: '/leaves',
  holidays: '/holidays',
  people: '/people',
  moments: '/moments',
  roles: '/admin/roles',
  person: (id: string) => `/people/${id}`,
  approvals: '/leaves/approvals',
  moment: (id: string) => `/moments/${id}`,
  /** Opens the Moments composer in kudos mode for this person (read by Moments in 35E). */
  giveKudos: (employeeId: string) => `/moments?compose=kudos&to=${employeeId}`,
  editProfile: '/me/profile',
} as const;
