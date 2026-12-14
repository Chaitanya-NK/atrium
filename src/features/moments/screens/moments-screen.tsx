'use client';

import { useTranslations } from 'next-intl';
import { Button, EmptyState, Skeleton } from '@kineticui/ui';
import { SparkleIcon } from '@kineticui/icons';
import { MomentCard } from '../components/moment-card';
import { MomentComposer } from '../components/moment-composer';
import { useMomentFeed } from '../hooks/use-moment-feed';
import { MomentFeedFilter } from '../enums/moment.enums';

interface MomentsScreenProps {
  /** ISO timestamp from the server; used for "3 hours ago". */
  now: string;
}

export function MomentsScreen({ now }: MomentsScreenProps) {
  const t = useTranslations('moments');
  const feed = useMomentFeed(MomentFeedFilter.Everyone, null);
  const nowDate = new Date(now);
  const moments = feed.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-8">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-muted mt-1">{t('subtitle')}</p>
      </header>

      <MomentComposer />

      {feed.isPending ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
        </div>
      ) : feed.isError ? (
        <EmptyState
          icon={<SparkleIcon />}
          title={t('errorTitle')}
          description={t('errorDescription')}
        />
      ) : moments.length === 0 ? (
        <EmptyState icon={<SparkleIcon />} title={t('empty')} />
      ) : (
        <div className="flex flex-col gap-4">
          {moments.map((moment) => (
            <MomentCard key={moment.id} moment={moment} now={nowDate} />
          ))}
          {feed.hasNextPage ? (
            <Button
              variant="outline"
              className="self-center"
              loading={feed.isFetchingNextPage}
              onClick={() => feed.fetchNextPage()}
            >
              {t('loadMore')}
            </Button>
          ) : null}
        </div>
      )}
    </div>
  );
}
