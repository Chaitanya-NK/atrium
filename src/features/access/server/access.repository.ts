import 'server-only';
import { callFn } from '@/server/db/call';
import {
  AccessPersonRowSchema,
  ActivityRowSchema,
  CanAssignRowSchema,
  MatrixRowSchema,
  RoleKeysRowSchema,
  RoleRowSchema,
  type AccessOverview,
  type AccessPerson,
  type SetRolesInput,
} from '../schemas/access.schema';
import { pivotMatrix } from '../utils/access.utils';

export const accessRepository = {
  listPeople(actorId: string, search: string | null): Promise<AccessPerson[]> {
    return callFn('access_list_people', [actorId, search], AccessPersonRowSchema);
  },

  async getOverview(actorId: string): Promise<AccessOverview> {
    const [roles, matrix, activity, [rights]] = await Promise.all([
      callFn('access_list_roles', [actorId], RoleRowSchema),
      callFn('access_permission_matrix', [actorId], MatrixRowSchema),
      callFn('access_list_activity', [actorId], ActivityRowSchema),
      callFn('access_can_assign', [actorId], CanAssignRowSchema),
    ]);
    return {
      meUserId: actorId,
      canAssign: rights?.can_assign ?? false,
      roles,
      matrix: pivotMatrix(matrix),
      activity,
    };
  },

  async setRoles(actorId: string, input: SetRolesInput) {
    const [row] = await callFn(
      'access_set_roles',
      [actorId, input.userId, input.roles],
      RoleKeysRowSchema,
    );
    if (!row) throw new Error('access_set_roles returned no row');
    return row.role_keys;
  },
};
