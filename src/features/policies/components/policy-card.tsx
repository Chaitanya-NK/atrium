'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Badge } from '@kineticui/ui';
import { ROUTES } from '@/shared/constants/routes';
import { PolicyState } from '../enums/policies.enums';
import { usePolicyDates } from '../hooks/use-policy-dates';
import type { PolicySummary } from '../schemas/policies.schema';

/** One policy in the library: what it is, its version, and where you stand with it. */
export function PolicyCard({ policy }: { policy: PolicySummary }) {
  const t = useTranslations('policies.card');
  const tc = useTranslations('policies.categories');
  const dates = usePolicyDates();
  const due = policy.state === PolicyState.Due;
  return (
    <Link
      href={ROUTES.policy(policy.id)}
      className={`bg-surface hover:border-border-strong flex flex-col gap-2.5 rounded-2xl border p-5 transition-colors ${
        due ? 'border-accent/50' : 'border-border'
      } ${policy.retired ? 'opacity-60' : ''}`}
    >
      <span className="flex items-center gap-2">
        <Badge variant="neutral" size="sm">
          {tc(policy.category)}
        </Badge>
        {policy.retired ? (
          <Badge variant="outline" size="sm">
            {t('retired')}
          </Badge>
        ) : null}
        <span className="text-subtle flex-1 text-right font-mono text-xs">v{policy.version}</span>
      </span>
      <span className="font-display text-lg font-semibold">{policy.title}</span>
      <span className="text-subtle text-xs">
        {t('updated', { date: dates.at(policy.publishedAt) })}
      </span>
      <span className="mt-auto self-start pt-1">
        {due ? (
          <Badge variant="solid" size="sm">
            {policy.newVersion ? t('dueNew') : t('due')}
            {policy.confirmBy ? ` · ${t('by', { date: dates.day(policy.confirmBy) })}` : ''}
          </Badge>
        ) : policy.state === PolicyState.Done ? (
          <Badge variant="success" size="sm">
            {policy.ackedAt ? t('done', { date: dates.at(policy.ackedAt) }) : t('doneUndated')}
          </Badge>
        ) : (
          <Badge variant="neutral" size="sm">
            {t('reference')}
          </Badge>
        )}
      </span>
    </Link>
  );
}
