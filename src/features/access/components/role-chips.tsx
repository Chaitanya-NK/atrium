import { useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { RoleKey } from '@/shared/enums/role-key.enum';
import { BASE_ROLE } from '../constants/access.constants';

export function RoleChips({ roles }: { roles: RoleKey[] }) {
  const t = useTranslations('access.roles');
  return (
    <ul className="flex flex-wrap gap-1.5">
      {roles.map((role) => (
        <li
          key={role}
          className={cn(
            'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
            role === RoleKey.Admin
              ? 'bg-accent text-accent-foreground'
              : role === BASE_ROLE
                ? 'border-border text-muted border'
                : 'bg-accent/15 text-accent',
          )}
        >
          {t(role)}
        </li>
      ))}
    </ul>
  );
}
