'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Avatar } from '@kineticui/ui';
import { ROUTES } from '@/shared/constants/routes';
import { avatarColor } from '@/shared/utils/avatar.utils';
import { MORE_FROM_TOPIC_COUNT } from '../constants/moments.constants';
import { MomentFeedFilter } from '../enums/moment.enums';
import { useMomentFeed } from '../hooks/use-moment-feed';
import type { Moment } from '../schemas/moment.schema';
import { RailCard } from './rail-card';

const PREVIEW_CHARS = 70;

export function PostSidePanel({ moment }: { moment: Moment }) {
  const t = useTranslations('moments.detail');
  const topic = moment.topics[0] ?? null;

  return (
    <aside className="flex min-w-0 flex-[1_1_280px] flex-col gap-4 lg:max-w-[320px]">
      {moment.tagged.length > 0 ? (
        <RailCard title={t('tagged')}>
          <ul className="flex flex-col gap-2.5">
            {moment.tagged.map((p) => (
              <li key={p.id}>
                <Link
                  href={ROUTES.person(p.id)}
                  className="flex items-center gap-2.5 text-[13px] hover:underline"
                >
                  <Avatar alt={p.name} size="sm" color={avatarColor(p.id)} />
                  {p.name}
                </Link>
              </li>
            ))}
          </ul>
        </RailCard>
      ) : null}
      {topic ? <MoreFromTopic topic={topic} currentId={moment.id} /> : null}
    </aside>
  );
}

function MoreFromTopic({ topic, currentId }: { topic: string; currentId: string }) {
  const t = useTranslations('moments.detail');
  const feed = useMomentFeed(MomentFeedFilter.Everyone, topic);
  const others = (feed.data?.pages[0]?.items ?? [])
    .filter((m) => m.id !== currentId)
    .slice(0, MORE_FROM_TOPIC_COUNT);

  return (
    <RailCard title={t('moreFrom', { topic })}>
      {others.length === 0 ? (
        <p className="text-muted text-[13px]">{t('nothingMore')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {others.map((m) => (
            <li key={m.id}>
              <Link
                href={ROUTES.moment(m.id)}
                className="text-accent line-clamp-2 text-[13px] hover:underline"
              >
                {m.body.length > PREVIEW_CHARS
                  ? `${m.body.slice(0, PREVIEW_CHARS)}…`
                  : m.body || m.authorName}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </RailCard>
  );
}
