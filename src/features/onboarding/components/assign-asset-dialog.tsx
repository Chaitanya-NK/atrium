'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Select,
  toast,
} from '@kineticui/ui';
import { AssetStatus, useAssets, useAssignAsset } from '@/features/assets';
import type { OnboardingLink } from '../enums/onboarding.enums';
import { useRefreshOnboarding } from '../hooks/use-onboarding';

/** The links that are asset kinds. */
export type AssetLink = Exclude<OnboardingLink, OnboardingLink.Buddy>;

interface AssignAssetDialogProps {
  /** null: closed. */
  target: { kind: AssetLink; employeeId: string; name: string; location: string } | null;
  today: string;
  onClose: () => void;
}

/** IT hands a joiner something from stock; the task it's for ticks itself. */
export function AssignAssetDialog({ target, today, onClose }: AssignAssetDialogProps) {
  const t = useTranslations('onboarding.assign');
  const tk = useTranslations('onboarding.link');
  const assets = useAssets();
  const assign = useAssignAsset();
  const refresh = useRefreshOnboarding();
  const [picked, setPicked] = useState('');

  // In stock, the joiner's office first.
  const stock = (assets.data?.assets ?? [])
    .filter((a) => target && (a.kind as string) === target.kind && a.status === AssetStatus.InStock)
    .sort(
      (a, b) => Number(b.location === target?.location) - Number(a.location === target?.location),
    );
  const assetId = picked || stock[0]?.id || '';

  function close() {
    setPicked('');
    onClose();
  }

  async function submit() {
    if (!target || !assetId) return;
    const result = await assign.mutateAsync({
      assetId,
      employeeId: target.employeeId,
      on: today,
      handedWith: '',
      note: '',
    });
    refresh(result);
    if (!result.ok) {
      toast.error(t('failed'));
      return;
    }
    const tag = stock.find((a) => a.id === assetId)?.tag ?? '';
    toast.success(t('done', { tag, name: target.name }));
    close();
  }

  return (
    <Dialog open={target !== null} onOpenChange={(open) => (open ? null : close())}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>
            {target ? t('title', { kind: tk(target.kind), name: target.name }) : ''}
          </DialogTitle>
          <DialogDescription>{t('subtitle')}</DialogDescription>
        </DialogHeader>
        {assets.isPending ? null : stock.length === 0 ? (
          <p className="text-muted text-sm">{t('noStock')}</p>
        ) : (
          <Select
            aria-label={t('asset')}
            value={assetId}
            onValueChange={setPicked}
            options={stock.map((a) => ({
              value: a.id,
              label: [a.tag, a.name, a.specs, a.location].filter(Boolean).join(' · '),
            }))}
          />
        )}
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={close}>
            {t('cancel')}
          </Button>
          <Button disabled={!assetId} loading={assign.isPending} onClick={submit}>
            {t('submit')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
