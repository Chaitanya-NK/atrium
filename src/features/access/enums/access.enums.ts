/** Must match the permission_scope enum in SQL. */
export enum PermissionScope {
  Own = 'own',
  Team = 'team',
  Department = 'department',
  All = 'all',
}

export enum AccessTab {
  People = 'people',
  Permissions = 'permissions',
  Activity = 'activity',
}
