'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Checkbox, toast } from '@kineticui/ui';
import { CheckCircleIcon } from '@kineticui/icons';
import { PolicyState } from '../enums/policies.enums';
import { useAckPolicy } from '../hooks/use-policies';
import { usePolicyDates } from '../hooks/use-policy-dates';
import type { PolicySummary } from '../schemas/policies.schema';

/** "I've read this" and Confirm, or when you confirmed. Nothing for a reference policy. */
export function ConfirmCard({ policy }: { policy: PolicySummary }) {
  const t = useTranslations('policies.confirm');
  const dates = usePolicyDates();
  const ack = useAckPolicy();
  const [ticked, setTicked] = useState(false);

  if (policy.retired || policy.state === PolicyState.Reference) return null;

  if (policy.state === PolicyState.Done) {
    return (
      <section className="border-success/40 bg-surface flex flex-col gap-1.5 rounded-2xl border p-5">
        <h2 className="text-success flex items-center gap-2 font-medium">
          <CheckCircleIcon size={18} aria-hidden /> {t('doneTitle')}
        </h2>
        <p className="text-muted text-sm">
          {policy.ackedAt
            ? t('doneBody', { date: dates.at(policy.ackedAt), time: dates.time(policy.ackedAt) })
            : t('doneUndated')}
        </p>
      </section>
    );
  }

  async function confirm() {
    const result = await ack.mutateAsync({ policyId: policy.id, version: policy.version });
    if (result.ok) toast.success(t('confirmed', { title: policy.title }));
    else toast.error(t(`errors.${result.code}`));
  }

  return (
    <section className="border-accent/50 bg-surface flex flex-col gap-3 rounded-2xl border p-5">
      <h2 className="font-medium">{t('title')}</h2>
      <p className="text-muted text-sm leading-relaxed">
        {policy.confirmBy
          ? t('askBy', { version: policy.version, date: dates.day(policy.confirmBy) })
          : t('ask', { version: policy.version })}
      </p>
      <label className="flex cursor-pointer items-start gap-2.5 text-sm">
        <Checkbox
          checked={ticked}
          onCheckedChange={(on) => setTicked(on === true)}
          className="mt-0.5"
        />
        <span>{t('statement', { title: policy.title, version: policy.version })}</span>
      </label>
      <Button onClick={confirm} disabled={!ticked || ack.isPending}>
        {ack.isPending ? t('confirming') : t('submit')}
      </Button>
    </section>
  );
}
