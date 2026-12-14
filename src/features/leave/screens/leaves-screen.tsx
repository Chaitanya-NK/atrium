'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, EmptyState, PageHeader, SkeletonCard } from '@kineticui/ui';
import { CalendarIcon, PlusIcon } from '@kineticui/icons';
import { BalanceCard } from '../components/balance-card';
import { HolidayList } from '../components/holiday-list';
import { LeaveRequestRow } from '../components/leave-request-row';
import { useLeaveOverview } from '../hooks/use-leave-overview';
import { toast } from '@kineticui/ui';
import { ApplyLeaveDialog } from '../components/apply-leave-dialog';
import { useApplyLeave } from '../hooks/use-apply-leave';
import type { ApplyLeaveInput } from '../schemas/leave.schema';

const BALANCE_SKELETONS = 3;

interface LeavesScreenProps {
  /** This year in the company's time zone, worked out on the server per request. */
  initialYear: number;
}

export function LeavesScreen({ initialYear }: LeavesScreenProps) {
  const t = useTranslations('leave');
  const years = [initialYear, initialYear + 1];
  const [year, setYear] = useState(initialYear);
  const overview = useLeaveOverview(year);

  const apply = useApplyLeave();
  const [applyOpen, setApplyOpen] = useState(false);
  const applyError = apply.data && !apply.data.ok ? t(`form.errors.${apply.data.code}`) : null;

  async function handleApply(values: ApplyLeaveInput) {
    const result = await apply.mutateAsync(values);
    if (result.ok) {
      setApplyOpen(false);
      apply.reset();
      toast.success(t('form.success', { days: result.data.days }));
    }
  }

  return (
    <div className="flex flex-col gap-6 p-8">
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={
          <Button onClick={() => setApplyOpen(true)}>
            <PlusIcon /> {t('apply')}
          </Button>
        }
      />

      <div role="group" aria-label={t('yearPicker')} className="flex gap-2">
        {years.map((y) => (
          <Button
            key={y}
            size="sm"
            variant={y === year ? 'soft' : 'ghost'}
            onClick={() => setYear(y)}
          >
            {y}
          </Button>
        ))}
      </div>

      {overview.isPending ? (
        <div className="grid gap-4 sm:grid-cols-3">
          {Array.from({ length: BALANCE_SKELETONS }, (_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : overview.isError ? (
        <EmptyState
          icon={<CalendarIcon />}
          title={t('errorTitle')}
          description={t('errorDescription')}
        />
      ) : (
        <div
          className={`flex flex-col gap-6 transition-opacity ${overview.isPlaceholderData ? 'opacity-60' : ''}`}
        >
          <div className="grid gap-4 sm:grid-cols-3">
            {overview.data.balances.map((balance) => (
              <BalanceCard key={balance.typeId} balance={balance} />
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <section className="border-border bg-surface rounded-2xl border px-5 py-2 lg:col-span-2">
              <h2 className="pt-3 text-sm font-medium">{t('requests.title')}</h2>
              {overview.data.requests.length === 0 ? (
                <p className="text-muted py-6 text-sm">{t('requests.empty', { year })}</p>
              ) : (
                <ul>
                  {overview.data.requests.map((request) => (
                    <LeaveRequestRow key={request.id} request={request} />
                  ))}
                </ul>
              )}
            </section>

            <HolidayList holidays={overview.data.holidays} />
          </div>
        </div>
      )}

      <ApplyLeaveDialog
        open={applyOpen}
        onOpenChange={(open) => {
          setApplyOpen(open);
          if (!open) apply.reset();
        }}
        types={overview.data?.types ?? []}
        submitError={applyError}
        onSubmit={handleApply}
      />
    </div>
  );
}
