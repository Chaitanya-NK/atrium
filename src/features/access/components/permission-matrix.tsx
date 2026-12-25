import { Fragment } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@kineticui/ui';
import { PermissionScope } from '../enums/access.enums';
import type { PermissionRow, RoleSummary } from '../schemas/access.schema';
import { permissionGroup } from '../utils/access.utils';

const SCOPE_STYLE: Record<PermissionScope, string> = {
  [PermissionScope.Own]: 'bg-surface-raised text-muted',
  [PermissionScope.Team]: 'bg-accent/10 text-accent',
  [PermissionScope.Department]: 'bg-accent/20 text-accent',
  [PermissionScope.All]: 'bg-accent text-accent-foreground',
};

export function PermissionMatrix({ rows, roles }: { rows: PermissionRow[]; roles: RoleSummary[] }) {
  const t = useTranslations('access');
  const groups = Map.groupBy(rows, (row) => permissionGroup(row.permission));

  return (
    <Table className="min-w-[720px]">
      <TableHead>
        <TableRow className="text-left">
          <TableHeader className="px-4 py-3 font-medium">{t('permission')}</TableHeader>
          {roles.map((role) => (
            <TableHeader key={role.key} className="px-2 py-3 text-center font-medium">
              <span className="block">{t(`roles.${role.key}`)}</span>
              <span className="text-subtle block text-[11px] font-normal">
                {t('holders', { count: role.holderCount })}
              </span>
            </TableHeader>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {[...groups].map(([group, groupRows]) => (
          <Fragment key={group}>
            <TableRow>
              <TableHeader
                colSpan={roles.length + 1}
                className="bg-surface-raised/50 text-subtle px-4 py-1.5 text-left font-mono text-[10px] tracking-wider uppercase"
              >
                {group}
              </TableHeader>
            </TableRow>
            {groupRows.map((row) => (
              <TableRow key={row.permission}>
                <TableCell className="px-4 py-2.5">
                  <span className="block">{row.description}</span>
                  <code className="text-subtle text-[11px]">{row.permission}</code>
                </TableCell>
                {roles.map((role) => {
                  const scope = row.scopes[role.key];
                  return (
                    <TableCell key={role.key} className="px-2 py-2.5 text-center">
                      {scope ? (
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[11px] font-medium',
                            SCOPE_STYLE[scope],
                          )}
                        >
                          {t(`scopes.${scope}`)}
                        </span>
                      ) : (
                        <span className="text-subtle" aria-label="—">
                          —
                        </span>
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </Fragment>
        ))}
      </TableBody>
    </Table>
  );
}
