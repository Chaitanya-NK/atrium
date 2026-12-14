import { describe, expect, it } from 'vitest';
import { RoleKey } from '@/shared/enums/role-key.enum';
import { PermissionScope } from '../enums/access.enums';
import { permissionGroup, pivotMatrix } from './access.utils';

describe('pivotMatrix', () => {
  it('turns permission × role rows into one row per permission', () => {
    const rows = [
      {
        permissionKey: 'leave.request.approve',
        description: 'Approve',
        roleKey: RoleKey.Manager,
        scope: PermissionScope.Team,
      },
      {
        permissionKey: 'leave.request.approve',
        description: 'Approve',
        roleKey: RoleKey.Hr,
        scope: PermissionScope.All,
      },
      { permissionKey: 'access.role.assign', description: 'Assign', roleKey: null, scope: null },
    ];
    expect(pivotMatrix(rows)).toEqual([
      {
        permission: 'leave.request.approve',
        description: 'Approve',
        scopes: { manager: 'team', hr: 'all' },
      },
      { permission: 'access.role.assign', description: 'Assign', scopes: {} },
    ]);
  });
});

describe('permissionGroup', () => {
  it('takes the first segment', () => {
    expect(permissionGroup('moment.announcement.create')).toBe('moment');
  });
});
