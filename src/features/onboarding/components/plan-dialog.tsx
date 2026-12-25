'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Input, Skeleton, Textarea, toast } from '@kineticui/ui';
import { PLAN_DETAILS_MAX, PLAN_TITLE_MAX } from '../constants/onboarding.constants';
import { useDayLabels } from '../hooks/use-day-labels';
import { usePlan, useSavePlan } from '../hooks/use-welcome';
import type { PlanDay } from '../schemas/welcome.schema';
import { FormFailure, WelcomeDialogFrame } from './welcome-dialog-frame';

interface PlanDialogProps {
  onboardingId: string;
  joinerName: string;
  today: string;
  open: boolean;
  onClose: () => void;
}

/** The manager (or HR) plans the joiner's first five working days, a line and notes each. */
export function PlanDialog({ onboardingId, joinerName, today, open, onClose }: PlanDialogProps) {
  const t = useTranslations('onboarding.plan');
  const first = joinerName.split(' ')[0] ?? joinerName;
  const plan = usePlan(onboardingId, open);
  return (
    <WelcomeDialogFrame
      open={open}
      onClose={onClose}
      title={t('title', { name: first })}
      description={t('subtitle', { name: first })}
      size="lg"
    >
      {plan.isPending ? (
        <Skeleton className="h-80 rounded-xl" />
      ) : plan.isError ? (
        <FormFailure message={t('loadFailed')} />
      ) : (
        <PlanForm
          key={plan.dataUpdatedAt}
          onboardingId={onboardingId}
          days={plan.data.days}
          today={today}
          onClose={onClose}
        />
      )}
    </WelcomeDialogFrame>
  );
}

function PlanForm({
  onboardingId,
  days,
  today,
  onClose,
}: {
  onboardingId: string;
  days: readonly PlanDay[];
  today: string;
  onClose: () => void;
}) {
  const t = useTranslations('onboarding.plan');
  const labels = useDayLabels(today);
  const save = useSavePlan();
  const [rows, setRows] = useState(
    days.map((d) => ({ day: d.day, date: d.date, title: d.title ?? '', details: d.details ?? '' })),
  );
  const [failure, setFailure] = useState<string | null>(null);

  const change = (day: number, field: 'title' | 'details', value: string) =>
    setRows((all) => all.map((r) => (r.day === day ? { ...r, [field]: value } : r)));
  const missing = rows.filter((r) => r.title.trim() === '' && r.details.trim() !== '');

  async function submit() {
    if (missing.length > 0) {
      setFailure(t('titleNeeded'));
      return;
    }
    setFailure(null);
    const result = await save.mutateAsync({
      onboardingId,
      days: rows.map((r) => ({ day: r.day, title: r.title, details: r.details })),
    });
    if (!result.ok) {
      setFailure(t(`errors.${result.code}`));
      return;
    }
    toast.success(t('saved'));
    onClose();
  }

  return (
    <div className="flex flex-col gap-3">
      <FormFailure message={failure} />
      <ol className="-mr-2 flex max-h-[58vh] flex-col gap-3 overflow-y-auto pr-2">
        {rows.map((r) => (
          <li
            key={`plan-day-${r.day}`}
            className="border-border grid gap-2 rounded-xl border p-3 sm:grid-cols-[96px_minmax(0,1fr)]"
          >
            <span className="flex flex-col">
              <span className="text-sm font-medium">{t('day', { day: r.day })}</span>
              <span className="text-subtle text-xs">{labels.date(r.date)}</span>
            </span>
            <span className="flex flex-col gap-2">
              <Input
                aria-label={t('titleLabel', { day: r.day })}
                value={r.title}
                maxLength={PLAN_TITLE_MAX}
                placeholder={t(r.day === 1 ? 'firstPlaceholder' : 'titlePlaceholder')}
                onChange={(e) => change(r.day, 'title', e.target.value)}
                invalid={missing.includes(r) || undefined}
              />
              <Textarea
                aria-label={t('detailsLabel', { day: r.day })}
                value={r.details}
                rows={2}
                maxLength={PLAN_DETAILS_MAX}
                placeholder={t('detailsPlaceholder')}
                onChange={(e) => change(r.day, 'details', e.target.value)}
              />
            </span>
          </li>
        ))}
      </ol>
      <div className="flex justify-end gap-3">
        <Button variant="ghost" onClick={onClose}>
          {t('cancel')}
        </Button>
        <Button loading={save.isPending} onClick={submit}>
          {t('save')}
        </Button>
      </div>
    </div>
  );
}
