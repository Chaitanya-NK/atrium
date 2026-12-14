'use client';

import { useTranslations } from 'next-intl';
import { Skeleton } from '@kineticui/ui';
import { useMomentRail } from '../hooks/use-moment-rail';
import { CelebrationsCard } from './celebrations-card';
import { RailCard } from './rail-card';
import { TrendingCard } from './trending-card';

interface MomentsRailProps {
  today: string;
  activeTopic: string | null;
  onTopic: (topic: string | null) => void;
}

export function MomentsRail({ today, activeTopic, onTopic }: MomentsRailProps) {
  const t = useTranslations('moments.rail');
  const rail = useMomentRail();

  return (
    <aside className="flex min-w-0 flex-[1_1_280px] flex-col gap-4 lg:max-w-[340px]">
      {rail.isPending ? (
        <>
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </>
      ) : rail.data ? (
        <>
          <CelebrationsCard celebrations={rail.data.celebrations} today={today} />
          <TrendingCard trending={rail.data.trending} activeTopic={activeTopic} onTopic={onTopic} />
        </>
      ) : null}
      <RailCard title={t('guidelinesTitle')}>
        <p className="text-muted text-[13px] leading-relaxed">{t('guidelines')}</p>
      </RailCard>
    </aside>
  );
}
