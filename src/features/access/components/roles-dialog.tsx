'use client';

import { useState } from 'react';
import { Dialog } from 'radix-ui';
import { useTranslations } from 'next-intl';
import { Button } from '@kineticui/ui';
import { cn } from '@kineticui/core';
import { CheckIcon } from '@kineticui/icons';
import { RoleKey } from '@/shared/enums/role-key.enum';
import { BASE_ROLE, SET_ROLES_RULES, type SetRolesRule } from '../constants/access.constants';
import { useSetRoles } from '../hooks/use-access';
import type { AccessPerson, RoleSummary } from '../schemas/access.schema';

const isRule = (code: string): code is SetRolesRule =>
  (SET_ROLES_RULES as readonly string[]).includes(code);

interface RolesDialogProps {
  person: AccessPerson | null;
  roles: RoleSummary[];
  meUserId: string;
  onClose: () => void;
}

export function RolesDialog({ person, roles, meUserId, onClose }: RolesDialogProps) {
  const t = useTranslations('access.dialog');
  return (
    <Dialog.Root open={person !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby={undefined}
          className="border-border bg-surface fixed top-1/2 left-1/2 z-50 flex w-[min(92vw,440px)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl border p-5 outline-none"
        >
          {person ? (
            <>
              <Dialog.Title className="text-[15px] font-semibold">
                {t('title', { name: person.name })}
              </Dialog.Title>
              {/* key: a different person gets a fresh form */}
              <RolesForm
                key={person.userId}
                person={person}
                roles={roles}
                meUserId={meUserId}
                onClose={onClose}
              />
            </>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function RolesForm({
  person,
  roles,
  meUserId,
  onClose,
}: Omit<RolesDialogProps, 'person'> & { person: AccessPerson }) {
  const t = useTranslations('access');
  const save = useSetRoles();
  const [selected, setSelected] = useState<Set<RoleKey>>(
    () => new Set([...person.roles, BASE_ROLE]),
  );
  const [error, setError] = useState<SetRolesRule | 'generic' | null>(null);

  const isMe = person.userId === meUserId;
  const lockedOn = (role: RoleKey) =>
    role === BASE_ROLE || (isMe && role === RoleKey.Admin && person.roles.includes(role));

  function toggle(role: RoleKey) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(role)) next.delete(role);
      else next.add(role);
      return next;
    });
  }

  function submit() {
    setError(null);
    save.mutate(
      { userId: person.userId, roles: [...selected] },
      {
        onSuccess: (result) =>
          result.ok ? onClose() : setError(isRule(result.code) ? result.code : 'generic'),
        onError: () => setError('generic'),
      },
    );
  }

  return (
    <>
      <ul className="flex flex-col gap-1">
        {roles.map(({ key }) => {
          const checked = selected.has(key);
          const locked = lockedOn(key);
          return (
            <li key={key}>
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                disabled={locked}
                onClick={() => toggle(key)}
                className="hover:bg-surface-raised flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm disabled:cursor-not-allowed disabled:hover:bg-transparent"
              >
                <span
                  className={cn(
                    'flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border',
                    checked
                      ? 'border-accent bg-accent text-accent-foreground'
                      : 'border-border-strong',
                    locked && 'opacity-60',
                  )}
                >
                  {checked ? <CheckIcon size={12} /> : null}
                </span>
                <span className="flex-1">{t(`roles.${key}`)}</span>
                {locked ? (
                  <span className="text-subtle text-xs">
                    {key === BASE_ROLE ? t('dialog.baseRole') : t('dialog.ownAdmin')}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>

      {error ? <p className="text-danger text-sm">{t(`errors.${error}`)}</p> : null}

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          {t('dialog.cancel')}
        </Button>
        <Button onClick={submit} loading={save.isPending}>
          {t('dialog.save')}
        </Button>
      </div>
    </>
  );
}
