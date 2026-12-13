'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@kineticui/ui';
import { LogOutIcon } from '@kineticui/icons';
import { useLogout } from '../hooks/use-logout';

interface UserCardProps {
  name: string;
  email: string;
}

export function UserCard({ name, email }: UserCardProps) {
  const t = useTranslations('auth');
  const logout = useLogout();
  return (
    <div className="border-border flex items-center gap-2 rounded-xl border p-2">
      <div className="flex min-w-0 flex-1 flex-col px-1">
        <span className="truncate text-sm font-medium">{name}</span>
        <span className="text-subtle truncate text-xs">{email}</span>
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t('signOut')}
        loading={logout.isPending}
        onClick={() => logout.mutate()}
      >
        <LogOutIcon />
      </Button>
    </div>
  );
}
