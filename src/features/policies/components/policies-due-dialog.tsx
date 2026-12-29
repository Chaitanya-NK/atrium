'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Skeleton,
  toast,
} from '@kineticui/ui';
import { CheckCircleIcon } from '@kineticui/icons';
import { POLICIES_ENDPOINTS } from '../constants/policies.constants';
import { PolicyState } from '../enums/policies.enums';
import { useAckPolicy, usePolicies } from '../hooks/use-policies';
import type { PolicySummary } from '../schemas/policies.schema';

/**
 * The welcome page's "Read and confirm the company policies": each one to confirm, opened as a PDF
 * in a new tab, then ticked here. The to-do ticks itself once all are confirmed.
 */
export function PoliciesDueDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations('policies.welcome');
  const list = usePolicies();
  const policies = (list.data?.policies ?? []).filter((p) => p.needsAck && !p.retired);
  const left = policies.filter((p) => p.state === PolicyState.Due).length;
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('subtitle')}</DialogDescription>
        </DialogHeader>
        {list.isPending ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : list.isError ? (
          <p className="text-danger text-sm">{t('error')}</p>
        ) : (
          <ul className="flex flex-col">
            {policies.map((p) => (
              <DueRow key={p.id} policy={p} />
            ))}
          </ul>
        )}
        <div className="flex items-center justify-end gap-3">
          {left === 0 && policies.length > 0 ? (
            <span className="text-success flex-1 text-sm">{t('allDone')}</span>
          ) : null}
          <Button variant={left === 0 ? 'primary' : 'ghost'} onClick={onClose}>
            {left === 0 ? t('done') : t('later')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DueRow({ policy }: { policy: PolicySummary }) {
  const t = useTranslations('policies.welcome');
  const ack = useAckPolicy();
  const [read, setRead] = useState(false);
  const done = policy.state === PolicyState.Done;

  async function confirm() {
    const result = await ack.mutateAsync({ policyId: policy.id, version: policy.version });
    if (!result.ok) toast.error(t(`errors.${result.code}`));
  }

  return (
    <li className="border-border flex flex-col gap-2 border-b py-3 last:border-b-0">
      <div className="flex items-center gap-3">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-medium">{policy.title}</span>
          <span className="text-subtle text-xs">{t('version', { version: policy.version })}</span>
        </span>
        <a
          href={POLICIES_ENDPOINTS.file(policy.versionId)}
          target="_blank"
          rel="noreferrer"
          onClick={() => setRead(true)}
          className="text-accent text-sm hover:underline"
        >
          {t('open')}
        </a>
      </div>
      {done ? (
        <span className="text-success flex items-center gap-1.5 text-sm">
          <CheckCircleIcon size={16} aria-hidden /> {t('confirmed')}
        </span>
      ) : (
        <div className="flex items-center gap-3">
          <label className="flex flex-1 cursor-pointer items-start gap-2.5 text-sm">
            <Checkbox
              checked={read}
              onCheckedChange={(on) => setRead(on === true)}
              className="mt-0.5"
            />
            <span>{t('statement')}</span>
          </label>
          <Button size="sm" onClick={confirm} disabled={!read || ack.isPending}>
            {t('confirm')}
          </Button>
        </div>
      )}
    </li>
  );
}
