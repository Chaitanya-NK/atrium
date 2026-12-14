'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { Avatar } from '@kineticui/ui';
import { cn } from '@kineticui/core';
import { HeartIcon, TrashIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { useDeleteMoment, useToggleMomentLike } from '../hooks/use-moment-mutations';
import type { Moment } from '../schemas/moment.schema';
import Image from 'next/image';

interface MomentCardProps {
  moment: Moment;
  now: Date;
}

export function MomentCard({ moment, now }: MomentCardProps) {
  const t = useTranslations('moments');
  const format = useFormatter();
  const toggleLike = useToggleMomentLike();
  const remove = useDeleteMoment();
  const [confirming, setConfirming] = useState(false);

  return (
    <article className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
      <header className="flex items-center gap-3">
        <Avatar alt={moment.authorName} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <Link
            href={ROUTES.person(moment.authorEmployeeId)}
            className="block truncate text-sm font-medium hover:underline"
          >
            {moment.authorName}
          </Link>
          <span className="text-muted block truncate text-xs">
            {moment.authorTitle} · {format.relativeTime(new Date(moment.createdAt), now)}
          </span>
        </div>

        {moment.isMine && !confirming ? (
          <button
            type="button"
            aria-label={t('delete')}
            onClick={() => setConfirming(true)}
            className="text-subtle hover:bg-surface-raised hover:text-foreground rounded-lg p-2"
          >
            <TrashIcon size={16} />
          </button>
        ) : null}
      </header>

      {moment.body ? (
        <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">{moment.body}</p>
      ) : null}

      {moment.images.length > 0 ? (
        <div className={cn('grid gap-2', moment.images.length > 1 && 'grid-cols-2')}>
          {moment.images.map((src, index) => (
            <a
              key={src}
              href={src}
              target="_blank"
              rel="noreferrer"
              className={cn(
                'bg-surface-raised relative overflow-hidden rounded-xl',
                moment.images.length === 1 ? 'aspect-video' : 'aspect-square',
              )}
            >
              <Image
                src={src}
                alt={t('images.alt', { index: index + 1, name: moment.authorName })}
                fill
                unoptimized
                sizes="(min-width: 768px) 336px, 50vw"
                className="object-cover"
              />
            </a>
          ))}
        </div>
      ) : null}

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
            onClick={() => remove.mutate(moment.id)}
            className="text-danger px-2 font-medium disabled:opacity-50"
          >
            {t('delete')}
          </button>
        </div>
      ) : null}

      <footer>
        <button
          type="button"
          aria-label={t('like')}
          aria-pressed={moment.likedByMe}
          onClick={() => toggleLike.mutate(moment.id)}
          className={cn(
            'flex items-center gap-1.5 text-sm transition-colors',
            moment.likedByMe ? 'text-accent' : 'text-muted hover:text-foreground',
          )}
        >
          <HeartIcon size={16} className={cn(moment.likedByMe && 'fill-current')} />
          {moment.likeCount}
        </button>
      </footer>
    </article>
  );
}
