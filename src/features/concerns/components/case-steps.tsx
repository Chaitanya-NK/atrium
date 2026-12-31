'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { KIND_GROUP } from '../constants/concerns.constants';
import type { ConcernCase } from '../schemas/concerns.schema';

/** Received → acknowledged → looking into it → closed, with when and what's due. */
export function CaseSteps({ concern }: { concern: ConcernCase }) {
  const t = useTranslations('concerns.steps');
  const tg = useTranslations('concerns.groups');
  const format = useFormatter();
  const at = (iso: string) =>
    format.dateTime(new Date(iso), { day: 'numeric', month: 'short', timeZone: APP_TIME_ZONE });
  const day = (d: string) =>
    format.dateTime(parseDateOnly(d), {
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const s = concern.status;
  const stage = s === 'new' ? 0 : s === 'acknowledged' ? 1 : s === 'closed' ? 3 : 2;
  const steps = [
    { label: t('received'), when: at(concern.receivedAt) },
    {
      label: t('acknowledged'),
      when: concern.acknowledgedAt
        ? t('ackBy', { day: at(concern.acknowledgedAt), group: tg(KIND_GROUP[concern.kind]) })
        : t('ackDue', { day: day(concern.acknowledgeBy) }),
    },
    {
      label: s === 'waiting' ? t('waiting') : t('looking'),
      when: stage < 3 ? t('outcomeDue', { day: day(concern.outcomeBy) }) : '',
    },
    { label: t('closed'), when: concern.closedAt ? at(concern.closedAt) : '' },
  ];
  return (
    <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {steps.map((step, i) => (
        <li key={step.label} className="flex flex-col gap-1.5">
          <span
            className={cn(
              'h-1 rounded-full',
              i < stage || stage === 3 ? 'bg-accent' : i === stage ? 'bg-accent/40' : 'bg-border',
            )}
          />
          <span className={cn('text-sm font-medium', i > stage && 'text-subtle')}>
            {step.label}
          </span>
          <span className="text-subtle text-xs">{step.when}</span>
        </li>
      ))}
    </ol>
  );
}
