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
} as const;
