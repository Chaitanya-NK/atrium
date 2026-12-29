'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Badge } from '@kineticui/ui';
import { cn } from '@kineticui/core';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import type { Announcement } from '../schemas/announcements.schema';
import { AudienceChips } from './audience-chips';

interface AnnouncementCardProps {
  item: Announcement;
  selected: boolean;
  onSelect: () => void;
}

/** One announcement in the list: its state, title, first lines, who it's for. */
export function AnnouncementCard({ item, selected, onSelect }: AnnouncementCardProps) {
  const t = useTranslations('announcements');
  const format = useFormatter();
  const day = (iso: string) =>
    format.dateTime(new Date(iso), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: APP_TIME_ZONE,
    });
  const toConfirm =
    item.forMe && item.needsAck && !item.confirmedAt && !item.draft && !item.scheduled;
  const unread = item.forMe && !item.openedAt && !item.draft && !item.scheduled;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'bg-surface flex w-full flex-col gap-2.5 rounded-2xl border p-5 text-left transition-colors',
        selected ? 'border-accent' : 'border-border hover:border-border-strong',
      )}
    >
      <span className="flex flex-wrap items-center gap-2">
        {item.draft ? <Badge size="sm">{t('state.draft')}</Badge> : null}
        {item.scheduled ? (
          <Badge size="sm" variant="info">
            {t('state.scheduled', {
              when: format.dateTime(new Date(item.publishAt), {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                hour: 'numeric',
                minute: '2-digit',
                timeZone: APP_TIME_ZONE,
              }),
            })}
          </Badge>
        ) : null}
        {item.pinned && !item.past ? (
          <Badge size="sm" variant="solid">
            {t('state.pinned')}
          </Badge>
        ) : null}
        {toConfirm ? (
          <Badge size="sm" variant="warning">
            {t('state.confirm')}
          </Badge>
        ) : null}
        {item.forMe && item.needsAck && item.confirmedAt ? (
          <Badge size="sm" variant="success">
            {t('state.confirmed', { on: day(item.confirmedAt) })}
          </Badge>
        ) : null}
        <span className="flex-1" />
        {unread ? (
          <span className="bg-accent size-2 rounded-full" aria-label={t('unread')} />
        ) : null}
      </span>
      <span className="font-display text-lg font-semibold">{item.title}</span>
      {item.body.trim() !== item.title.trim() ? (
        <span className="text-muted line-clamp-2 text-sm leading-relaxed">{item.body}</span>
      ) : null}
      <span className="text-subtle flex flex-wrap items-center gap-2 text-xs">
        <span>
          {item.author} · {day(item.publishAt)}
        </span>
        <AudienceChips all={item.audienceAll} items={item.audience} />
        {item.endsOn ? (
          <span>
            ·{' '}
            {t('until', {
              day: format.dateTime(parseDateOnly(item.endsOn), {
                day: 'numeric',
                month: 'short',
                timeZone: DATE_ONLY_TIME_ZONE,
              }),
            })}
          </span>
        ) : null}
        <span className="flex-1" />
        {item.stats ? (
          <span className="text-muted">
            {item.draft || item.scheduled
              ? t('stats.notSent')
              : item.needsAck
                ? t('stats.confirmed', { n: item.stats.confirmed, of: item.stats.reach })
                : t('stats.opened', { n: item.stats.opened, of: item.stats.reach })}
          </span>
        ) : null}
      </span>
    </button>
  );
}
