import { z } from 'zod';
import { RoleKey } from '@/shared/enums/role-key.enum';
import { PermissionScope } from '../enums/access.enums';

// ---- What the app uses ----

export const AccessPersonSchema = z.object({
  userId: z.uuid(),
  employeeId: z.uuid(),
  name: z.string(),
  email: z.string(),
  title: z.string(),
  departmentName: z.string(),
  roles: z.array(z.enum(RoleKey)),
});
export type AccessPerson = z.infer<typeof AccessPersonSchema>;

export const RoleSummarySchema = z.object({
  key: z.enum(RoleKey),
  name: z.string(),
  holderCount: z.number().int(),
});
export type RoleSummary = z.infer<typeof RoleSummarySchema>;

export const PermissionRowSchema = z.object({
  permission: z.string(),
  description: z.string(),
  scopes: z.partialRecord(z.enum(RoleKey), z.enum(PermissionScope)),
});
export type PermissionRow = z.infer<typeof PermissionRowSchema>;

export const ActivityEntrySchema = z.object({
  id: z.string(),
  createdAt: z.iso.datetime(),
  actorName: z.string().nullable(),
  targetName: z.string().nullable(),
  added: z.array(z.enum(RoleKey)),
  removed: z.array(z.enum(RoleKey)),
});
export type ActivityEntry = z.infer<typeof ActivityEntrySchema>;

export const AccessOverviewSchema = z.object({
  meUserId: z.uuid(),
  canAssign: z.boolean(),
  roles: z.array(RoleSummarySchema),
  matrix: z.array(PermissionRowSchema),
  activity: z.array(ActivityEntrySchema),
});
export type AccessOverview = z.infer<typeof AccessOverviewSchema>;

export const PeopleQuerySchema = z.object({ search: z.string().max(100).optional() });

export const SetRolesSchema = z.object({
  userId: z.uuid(),
  roles: z.array(z.enum(RoleKey)).min(1),
});
export type SetRolesInput = z.infer<typeof SetRolesSchema>;

// ---- What the database returns ----

export const AccessPersonRowSchema = z
  .object({
    user_id: z.uuid(),
    employee_id: z.uuid(),
    name: z.string(),
    email: z.string(),
    title: z.string(),
    department_name: z.string(),
    role_keys: z.array(z.enum(RoleKey)),
  })
  .transform((r) => ({
    userId: r.user_id,
    employeeId: r.employee_id,
    name: r.name,
    email: r.email,
    title: r.title,
    departmentName: r.department_name,
    roles: r.role_keys,
  }));

export const RoleRowSchema = z
  .object({ key: z.enum(RoleKey), name: z.string(), holder_count: z.number().int() })
  .transform((r) => ({ key: r.key, name: r.name, holderCount: r.holder_count }));

export const MatrixRowSchema = z
  .object({
    permission_key: z.string(),
    description: z.string(),
    role_key: z.enum(RoleKey).nullable(),
    scope: z.enum(PermissionScope).nullable(),
  })
  .transform((r) => ({
    permissionKey: r.permission_key,
    description: r.description,
    roleKey: r.role_key,
    scope: r.scope,
  }));
export type MatrixRow = z.output<typeof MatrixRowSchema>;

export const ActivityRowSchema = z
  .object({
    id: z.coerce.string(),
    created_at: z.iso.datetime(),
    actor_name: z.string().nullable(),
    target_name: z.string().nullable(),
    added: z.array(z.enum(RoleKey)),
    removed: z.array(z.enum(RoleKey)),
  })
  .transform((r) => ({
    id: r.id,
    createdAt: r.created_at,
    actorName: r.actor_name,
    targetName: r.target_name,
    added: r.added,
    removed: r.removed,
  }));

export const CanAssignRowSchema = z.object({ can_assign: z.boolean() });
export const RoleKeysRowSchema = z.object({ role_keys: z.array(z.enum(RoleKey)) });
