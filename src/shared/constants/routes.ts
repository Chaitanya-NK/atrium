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
} as const;
