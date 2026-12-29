'use client';

import { type ReactNode, useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { HeartIcon, MegaphoneIcon, TrashIcon, ChatIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { MomentKind } from '../enums/moment.enums';
import { useDeleteMoment, useToggleMomentLike } from '../hooks/use-moment-mutations';
import type { Moment } from '../schemas/moment.schema';
import { likedBySummary } from '../utils/moment.utils';
import { KudosBlock } from './kudos-block';
import { MomentBody } from './moment-body';
import { MomentPhotos } from './moment-photos';
import { PersonAvatar } from '@/features/people';

interface MomentCardProps {
  moment: Moment;
  now: Date;
  onTopic: (topic: string) => void;
  /** Called after the post is deleted (the post page goes back to the feed). */
  onDeleted?: () => void;
  /** On the post's own page, "Open post" would link to itself. */
  hideOpenLink?: boolean;
  /** Extra content inside the card, below the footer (the comment thread). */
  children?: ReactNode;
}

export function MomentCard({
  moment,
  now,
  onTopic,
  onDeleted,
  hideOpenLink = false,
  children,
}: MomentCardProps) {
  const t = useTranslations('moments');
  const format = useFormatter();
  const toggleLike = useToggleMomentLike();
  const remove = useDeleteMoment();
  const [confirming, setConfirming] = useState(false);

  const isAnnouncement = moment.kind === MomentKind.Announcement;
  const firstTagged = moment.tagged[0];
  const liked = likedBySummary(moment);
  const likedItems = [
    ...(liked.includesMe ? [t('you')] : []),
    ...liked.names,
    ...(liked.others > 0 ? [t('othersCount', { count: liked.others })] : []),
  ];

  return (
    <article
      className={cn(
        'bg-surface flex flex-col gap-3 rounded-2xl border p-4',
        isAnnouncement ? 'border-amber-400/50' : 'border-border',
      )}
    >
      {isAnnouncement ? (
        <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-amber-300 uppercase">
          <MegaphoneIcon size={14} /> {t('announcement')}
          <Link
            href={ROUTES.announcements}
            className="text-muted ms-auto font-normal tracking-normal normal-case hover:underline"
          >
            {t('openAnnouncements')}
          </Link>
        </p>
      ) : null}

      <header className="flex items-center gap-2.5">
        <PersonAvatar id={moment.authorEmployeeId} name={moment.authorName} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">
            <Link href={ROUTES.person(moment.authorEmployeeId)} className="hover:underline">
              {moment.authorName}
            </Link>
            {firstTagged ? (
              <span className="text-muted font-normal">
                {' '}
                {t('withPeople', { name: firstTagged.name, others: moment.tagged.length - 1 })}
              </span>
            ) : null}
          </p>
          <p className="text-muted truncate text-xs">
            {moment.departmentName} · {format.relativeTime(new Date(moment.createdAt), now)} ·{' '}
            {moment.locationName}
          </p>
        </div>
        {moment.topics.slice(0, 2).map((topic) => (
          <button
            key={topic}
            type="button"
            onClick={() => onTopic(topic)}
            className="bg-accent/15 text-accent hover:bg-accent/25 shrink-0 rounded-full px-2.5 py-0.5 text-[11px]"
          >
            #{topic}
          </button>
        ))}
        {moment.isMine && !confirming ? (
          <button
            type="button"
            aria-label={t('delete')}
            onClick={() => setConfirming(true)}
            className="text-subtle hover:bg-surface-raised hover:text-foreground shrink-0 rounded-lg p-2"
          >
            <TrashIcon size={15} />
          </button>
        ) : null}
      </header>

      {moment.kudos ? (
        <KudosBlock kudos={moment.kudos} body={moment.body} onTopic={onTopic} />
      ) : moment.body ? (
        <MomentBody body={moment.body} onTopic={onTopic} />
      ) : null}

      <MomentPhotos images={moment.images} authorName={moment.authorName} />

      {confirming ? (
        <div className="bg-surface-raised flex items-center gap-2 rounded-xl p-3 text-sm">
          <span className="flex-1">{t('confirmDelete')}</span>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="text-muted hover:text-foreground px-2"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() => remove.mutate(moment.id, { onSuccess: onDeleted })}
            className="text-danger px-2 font-medium disabled:opacity-50"
          >
            {t('delete')}
          </button>
        </div>
      ) : null}

      <footer className="border-border flex items-center gap-2 border-t pt-2">
        <button
          type="button"
          aria-label={t('like')}
          aria-pressed={moment.likedByMe}
          onClick={() => toggleLike.mutate(moment.id)}
          className={cn(
            'flex h-[34px] items-center gap-1.5 rounded-lg px-3 text-[13px] transition-colors',
            moment.likedByMe
              ? 'bg-accent/15 text-accent'
              : 'text-muted hover:bg-surface-raised hover:text-foreground',
          )}
        >
          <HeartIcon size={15} className={cn(moment.likedByMe && 'fill-current')} />
          {moment.likeCount}
        </button>
        <Link
          href={ROUTES.moment(moment.id)}
          aria-label={t('commentsLabel', { count: moment.commentCount })}
          className="text-muted hover:bg-surface-raised hover:text-foreground flex h-[34px] items-center gap-1.5 rounded-lg px-3 text-[13px]"
        >
          <ChatIcon size={15} />
          {moment.commentCount}
        </Link>
        {hideOpenLink ? null : (
          <Link href={ROUTES.moment(moment.id)} className="text-accent text-[13px] hover:underline">
            {t('openPost')}
          </Link>
        )}
        {likedItems.length > 0 ? (
          <span className="text-muted ml-auto truncate text-xs">
            {format.list(likedItems, { type: 'conjunction' })}
          </span>
        ) : null}
      </footer>

      {children}
    </article>
  );
}
