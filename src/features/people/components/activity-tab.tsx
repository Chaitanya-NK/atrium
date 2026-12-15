'use client';

import { useTranslations } from 'next-intl';
import { Button, Skeleton } from '@kineticui/ui';
import { useProfileMoments } from '../hooks/use-my-profile';
import { MomentTile } from './moment-tile';
import { ProfileHistoryList } from './profile-history-list';
import { ProfileSectionCard } from './profile-section-card';

interface ActivityTabProps {
  employeeId: string;
  isMe: boolean;
}

/** Everything they posted, gave or received on Moments, and the profile's change history. */
export function ActivityTab({ employeeId, isMe }: ActivityTabProps) {
  const t = useTranslations('people.activity');
  const tr = useTranslations('people.recent');
  const moments = useProfileMoments(employeeId, true);
  const items = moments.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
      <ProfileSectionCard title={t('moments')}>
        {moments.isPending ? (
          <Skeleton className="h-40 rounded-xl" />
        ) : moments.isError ? (
          <p className="text-danger text-sm">{t('error')}</p>
        ) : items.length === 0 ? (
          <p className="text-muted text-sm">{tr(isMe ? 'emptyMine' : 'empty')}</p>
        ) : (
          <>
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {items.map((moment) => (
                <MomentTile key={moment.id} moment={moment} />
              ))}
            </ul>
            {moments.hasNextPage ? (
              <Button
                variant="outline"
                className="self-center"
                loading={moments.isFetchingNextPage}
                onClick={() => moments.fetchNextPage()}
              >
                {t('loadMore')}
              </Button>
            ) : null}
          </>
        )}
      </ProfileSectionCard>

      <ProfileSectionCard title={t('history')}>
        <ProfileHistoryList employeeId={employeeId} />
      </ProfileSectionCard>
    </div>
  );
}
