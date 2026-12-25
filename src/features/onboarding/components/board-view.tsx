'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { EmptyState, Skeleton, Tabs, TabsList, TabsTrigger } from '@kineticui/ui';
import { UserPlusIcon } from '@kineticui/icons';
import { OnboardingStage } from '../enums/onboarding.enums';
import { useDayLabels } from '../hooks/use-day-labels';
import { useOnboardingBoard } from '../hooks/use-onboarding';
import { boardStats } from '../utils/onboarding.utils';
import { JoinerCard } from './joiner-card';
import { StatBox } from './stat-box';

const STAGES: readonly OnboardingStage[] = Object.values(OnboardingStage);

/** HR's view: everyone joining, everyone in their first month, and the recently done. */
export function BoardView({ today }: { today: string }) {
  const t = useTranslations('onboarding.board');
  const days = useDayLabels(today);
  const board = useOnboardingBoard(true);
  const [stage, setStage] = useState(OnboardingStage.Soon);

  if (board.isPending) return <Skeleton className="h-96 rounded-2xl" />;
  if (board.isError) {
    return (
      <EmptyState icon={<UserPlusIcon />} title={t('errorTitle')} description={t('errorBody')} />
    );
  }

  const rows = board.data.rows;
  const stats = boardStats(rows, today);
  // Starting soon: the soonest first. Done: the most recent first.
  const shown = rows.filter((r) => r.stage === stage);
  if (stage === OnboardingStage.Done) shown.reverse();

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatBox
          label={t('stats.soon')}
          value={String(stats.soon.count)}
          hint={
            stats.soon.next
              ? t('stats.soonNext', {
                  name: stats.soon.next.person.name.split(' ')[0] ?? '',
                  date: days.date(stats.soon.next.startDate),
                })
              : t('stats.soonNone')
          }
        />
        <StatBox
          label={t('stats.first30')}
          value={String(stats.first30.count)}
          hint={stats.first30.names.join(', ') || t('stats.first30None')}
        />
        <StatBox
          label={t('stats.late')}
          value={String(stats.late.count)}
          hint={
            stats.late.worst
              ? t('stats.lateWorst', {
                  name: stats.late.worst.person.name.split(' ')[0] ?? '',
                  titles: stats.late.worst.lateTitles.slice(0, 2).join(', ').toLowerCase(),
                })
              : t('stats.lateNone')
          }
          tone={stats.late.count > 0 ? 'text-danger' : undefined}
        />
        <StatBox
          label={t('stats.ready')}
          value={t('stats.readyValue', { ready: stats.ready.ready, of: stats.ready.of })}
          hint={t('stats.readyHint')}
          tone={
            stats.ready.of > 0 && stats.ready.ready === stats.ready.of ? 'text-success' : undefined
          }
        />
      </div>

      <Tabs
        defaultValue={OnboardingStage.Soon}
        value={stage}
        onValueChange={(v) => setStage(v as OnboardingStage)}
        variant="pill"
      >
        <TabsList aria-label={t('stageLabel')}>
          {STAGES.map((s) => (
            <TabsTrigger key={`stage-${s}`} value={s}>
              {t(`stages.${s}`)}{' '}
              <span className="opacity-70">{rows.filter((r) => r.stage === s).length}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {shown.length === 0 ? (
        <EmptyState
          icon={<UserPlusIcon />}
          title={t(`empty.${stage}.title`)}
          description={t(`empty.${stage}.body`)}
        />
      ) : (
        <div className="flex flex-col gap-4">
          {shown.map((row) => (
            <JoinerCard key={row.id} row={row} today={today} />
          ))}
        </div>
      )}
    </div>
  );
}
