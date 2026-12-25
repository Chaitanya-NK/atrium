'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Button,
  Combobox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  toast,
} from '@kineticui/ui';
import { usePeopleOptions } from '@/features/people';
import { useSetBuddy } from '../hooks/use-onboarding';

interface BuddyDialogProps {
  onboardingId: string;
  joiner: { id: string; name: string };
  current: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Pick (or change, or clear) the colleague who shows a joiner around. */
export function BuddyDialog({
  onboardingId,
  joiner,
  current,
  open,
  onOpenChange,
}: BuddyDialogProps) {
  const t = useTranslations('onboarding.buddy');
  const people = usePeopleOptions();
  const setBuddy = useSetBuddy();
  const [buddyId, setBuddyId] = useState(current ?? '');

  const options = (people.data ?? [])
    .filter((p) => p.id !== joiner.id)
    .map((p) => ({ value: p.id, label: `${p.name} · ${p.title}` }));
  const first = joiner.name.split(' ')[0] ?? joiner.name;

  async function save(next: string) {
    const result = await setBuddy.mutateAsync({ onboardingId, buddyId: next });
    if (!result.ok) {
      toast.error(t(`errors.${result.code}`));
      return;
    }
    const name = (people.data ?? []).find((p) => p.id === next)?.name;
    toast.success(name ? t('picked', { name, joiner: first }) : t('cleared', { joiner: first }));
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{t('title', { name: first })}</DialogTitle>
          <DialogDescription>{t('subtitle', { name: first })}</DialogDescription>
        </DialogHeader>
        <Combobox
          aria-label={t('person')}
          options={options}
          value={buddyId}
          onValueChange={(id) => setBuddyId(id)}
          placeholder={t('placeholder')}
          searchPlaceholder={t('search')}
          emptyText={t('noPeople')}
        />
        <div className="flex justify-between gap-3">
          {current ? (
            <Button variant="ghost" loading={setBuddy.isPending} onClick={() => save('')}>
              {t('clear')}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-3">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              {t('cancel')}
            </Button>
            <Button
              disabled={!buddyId || buddyId === current}
              loading={setBuddy.isPending}
              onClick={() => save(buddyId)}
            >
              {t('save')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
