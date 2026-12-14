'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button, EmptyState, Skeleton } from '@kineticui/ui';
import { SparkleIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { MomentCard } from '../components/moment-card';
import { MomentComments } from '../components/moment-comments';
import { PostSidePanel } from '../components/post-side-panel';
import { MOMENT_PARAMS } from '../constants/moments.constants';
import { useMoment } from '../hooks/use-moment-detail';

interface MomentDetailScreenProps {
  id: string;
  /** ISO timestamp from the server, for relative times. */
  now: string;
}

export function MomentDetailScreen({ id, now }: MomentDetailScreenProps) {
  const t = useTranslations('moments.detail');
  const router = useRouter();
  const moment = useMoment(id);
  const nowDate = new Date(now);

  const openTopic = (topic: string) =>
    router.push(`${ROUTES.moments}?${new URLSearchParams({ [MOMENT_PARAMS.topic]: topic })}`);

  return (
    <div className="flex min-h-full flex-col">
      <header className="border-border border-b">
        <div className="mx-auto flex w-full max-w-[1080px] items-center gap-2 px-7 py-3.5 text-sm">
          <Link href={ROUTES.moments} className="text-muted hover:text-foreground">
            {t('breadcrumb')}
          </Link>
          <span className="text-subtle" aria-hidden>
            /
          </span>
          <h1 className="font-semibold">{t('title')}</h1>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1080px] flex-wrap items-start gap-5 px-7 py-6">
        <div className="flex max-w-[760px] min-w-0 flex-[999_1_520px] flex-col">
          {moment.isPending ? (
            <Skeleton className="h-80 rounded-2xl" />
          ) : moment.isError ? (
            <EmptyState
              icon={<SparkleIcon />}
              title={t('notFound')}
              actions={
                <Button variant="outline" onClick={() => router.push(ROUTES.moments)}>
                  {t('back')}
                </Button>
              }
            />
          ) : (
            <MomentCard
              moment={moment.data}
              now={nowDate}
              onTopic={openTopic}
              onDeleted={() => router.push(ROUTES.moments)}
              hideOpenLink
            >
              <MomentComments momentId={id} now={nowDate} />
            </MomentCard>
          )}
        </div>

        {moment.data ? <PostSidePanel moment={moment.data} /> : null}
      </div>
    </div>
  );
}
