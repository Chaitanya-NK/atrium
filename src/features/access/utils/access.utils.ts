import type { MatrixRow, PermissionRow } from '../schemas/access.schema';

/** Long rows (permission × role) → one row per permission with a scope per role. */
export function pivotMatrix(rows: MatrixRow[]): PermissionRow[] {
  const byPermission = new Map<string, PermissionRow>();
  for (const row of rows) {
    const entry = byPermission.get(row.permissionKey) ?? {
      permission: row.permissionKey,
      description: row.description,
      scopes: {},
    };
    if (row.roleKey && row.scope) entry.scopes[row.roleKey] = row.scope;
    byPermission.set(row.permissionKey, entry);
  }
  return [...byPermission.values()];
}

/** "leave.request.approve" → "leave": groups rows in the matrix. */
export const permissionGroup = (permission: string): string =>
  permission.split('.')[0] ?? permission;
