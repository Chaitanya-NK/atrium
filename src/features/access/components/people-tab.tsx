'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Avatar, Button, Input, Skeleton } from '@kineticui/ui';
import { SearchIcon } from '@kineticui/icons';
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value';
import { SEARCH_DEBOUNCE_MS } from '@/shared/constants/app.constants';
import { avatarColor } from '@/shared/utils/avatar.utils';
import { useAccessPeople } from '../hooks/use-access';
import type { AccessOverview, AccessPerson } from '../schemas/access.schema';
import { RoleChips } from './role-chips';
import { RolesDialog } from './roles-dialog';

export function PeopleTab({ overview }: { overview: AccessOverview }) {
  const t = useTranslations('access');
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search.trim(), SEARCH_DEBOUNCE_MS);
  const people = useAccessPeople(debounced);
  const [editing, setEditing] = useState<AccessPerson | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <Input
        leading={<SearchIcon />}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t('search')}
        aria-label={t('search')}
        wrapperClassName="max-w-md"
      />
      {overview.canAssign ? null : <p className="text-muted text-sm">{t('readOnly')}</p>}

      {people.isPending ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : people.data?.length === 0 ? (
        <p className="text-muted text-sm">{t('noPeople')}</p>
      ) : (
        <ul className="divide-border border-border bg-surface divide-y overflow-hidden rounded-2xl border">
          {people.data?.map((person) => (
            <li key={person.userId} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Avatar alt={person.name} color={avatarColor(person.employeeId)} />
              <div className="min-w-0 flex-[1_1_200px]">
                <p className="truncate text-sm font-medium">{person.name}</p>
                <p className="text-muted truncate text-xs">
                  {person.title} · {person.departmentName} · {person.email}
                </p>
              </div>
              <div className="flex-[1_1_220px]">
                <RoleChips roles={person.roles} />
              </div>
              {overview.canAssign ? (
                <Button variant="outline" size="sm" onClick={() => setEditing(person)}>
                  {t('editRoles')}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <RolesDialog
        person={editing}
        roles={overview.roles}
        meUserId={overview.meUserId}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}
