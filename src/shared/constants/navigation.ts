import { RoleKey } from '@/shared/enums/role-key.enum';
import { ROUTES } from './routes';

export type NavSection = 'workspace' | 'me' | 'manage' | 'admin';
export type NavKey = 'home' | 'leaves' | 'holidays' | 'people' | 'moments' | 'approvals' | 'roles';

export interface NavItem {
  key: NavKey;
  href: string;
  section: NavSection;
  /** Empty means every signed-in user. */
  roles: readonly RoleKey[];
}

export const NAV_SECTIONS: readonly NavSection[] = ['workspace', 'me', 'manage', 'admin'];

export const NAV_ITEMS: readonly NavItem[] = [
  { key: 'home', href: ROUTES.dashboard, section: 'workspace', roles: [] },
  { key: 'people', href: ROUTES.people, section: 'workspace', roles: [] },
  { key: 'moments', href: ROUTES.moments, section: 'workspace', roles: [] },
  { key: 'leaves', href: ROUTES.leaves, section: 'me', roles: [] },
  { key: 'holidays', href: ROUTES.holidays, section: 'me', roles: [] },
  { key: 'roles', href: ROUTES.roles, section: 'admin', roles: [RoleKey.Admin, RoleKey.Hr] },
  {
    key: 'approvals',
    href: ROUTES.approvals,
    section: 'manage',
    roles: [RoleKey.Manager, RoleKey.Hr],
  },
];
