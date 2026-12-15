'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button, EmptyState, SegmentedControl, Skeleton } from '@kineticui/ui';
import { SparkleIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { MomentCard } from '../components/moment-card';
import { MomentComposer } from '../components/moment-composer';
import { MomentsRail } from '../components/moments-rail';
import { MOMENT_FEED_TABS } from '../constants/moments.constants';
import { MomentFeedFilter } from '../enums/moment.enums';
import { useComposeFromUrl } from '../hooks/use-compose-from-url';
import { useMomentFeed } from '../hooks/use-moment-feed';
import { parseFeedFilter, useMomentFilters } from '../hooks/use-moment-filters';
import { useState } from 'react';
import { ComposerDraft } from '../types/moment.types';

interface MomentsScreenProps {
  /** ISO timestamp from the server, for "3 hours ago". */
  now: string;
  /** Today as 'YYYY-MM-DD', from the server. */
  today: string;
}

export function MomentsScreen({ now, today }: MomentsScreenProps) {
  const t = useTranslations('moments');
  const { filter, topic, setFilter, setTopic } = useMomentFilters();
  const feed = useMomentFeed(filter, topic);
  const nowDate = new Date(now);
  const moments = feed.data?.pages.flatMap((page) => page.items) ?? [];
  const tabs = MOMENT_FEED_TABS.map((value) => ({ value, label: t(`tabs.${value}`) }));

  // Each "Write a post" gets a new version, so the composer remounts with the new draft.
  // The first draft can come from the URL ("Give kudos" on a profile).
  const urlDraft = useComposeFromUrl();
  const [draft, setDraft] = useState<{ version: number; value: ComposerDraft } | null>(() =>
    urlDraft ? { version: 1, value: urlDraft } : null,
  );
  const writeDraft = (value: ComposerDraft) =>
    setDraft((current) => ({ version: (current?.version ?? 0) + 1, value }));

  return (
    <div className="flex min-h-full flex-col">
      <header className="border-border border-b">
        <div className="mx-auto flex w-full max-w-[1080px] flex-wrap items-center gap-3 px-7 py-3.5">
          <h1 className="text-lg font-semibold">{t('title')}</h1>
          <SegmentedControl
            aria-label={t('tabsLabel')}
            className="ml-3 [&_button]:whitespace-nowrap"
            options={tabs}
            value={filter}
            defaultValue={MomentFeedFilter.Everyone}
            onValueChange={(value) => setFilter(parseFeedFilter(value))}
          />
          <Link href={ROUTES.people} className="text-accent ml-auto text-sm hover:underline">
            {t('peopleWall')}
          </Link>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1080px] flex-wrap items-start gap-5 px-7 py-6">
        <div className="flex max-w-[680px] min-w-0 flex-[999_1_520px] flex-col gap-4">
          {topic ? (
            <div className="border-border bg-surface flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm">
              <span className="flex-1">
                {t.rich('topicBanner', {
                  topic,
                  chip: (chunks) => <span className="text-accent">{chunks}</span>,
                })}
              </span>
              <button
                type="button"
                onClick={() => setTopic(null)}
                className="text-muted hover:text-foreground"
              >
                {t('clearTopic')}
              </button>
            </div>
          ) : null}

          <MomentComposer key={draft?.version ?? 0} draft={draft?.value} />

          {feed.isPending ? (
            <div className="flex flex-col gap-4">
              <Skeleton className="h-40 rounded-2xl" />
              <Skeleton className="h-40 rounded-2xl" />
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
                <MomentCard key={moment.id} moment={moment} now={nowDate} onTopic={setTopic} />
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

        <MomentsRail today={today} activeTopic={topic} onTopic={setTopic} onWrite={writeDraft} />
      </div>
    </div>
  );
}
