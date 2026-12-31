'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Badge } from '@kineticui/ui';
import { cn } from '@kineticui/core';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import type { EventItem } from '../schemas/events.schema';
import { placeOf } from '../utils/events.utils';
import { DateBlock } from './date-block';

/** One event in the list: when, where, how many, and what you said. */
export function EventCard({
  item,
  selected,
  onSelect,
  past,
}: {
  item: EventItem;
  selected: boolean;
  onSelect: () => void;
  past?: boolean;
}) {
  const t = useTranslations('events');
  const format = useFormatter();
  const time = (iso: string) =>
    format.dateTime(new Date(iso), { hour: 'numeric', minute: '2-digit', timeZone: APP_TIME_ZONE });
  const counts = [
    t('counts.going', { count: item.going }),
    item.capacity ? t('counts.places', { count: item.capacity }) : null,
    item.waiting ? t('counts.waiting', { count: item.waiting }) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const mine = item.cancelled
    ? { label: t('state.cancelled'), variant: 'danger' as const }
    : item.myAnswer === 'going'
      ? item.hasPlace
        ? { label: t('answers.going'), variant: 'solid' as const }
        : {
            label: t('state.waitlist', { place: (item.myPlace ?? 0) - (item.capacity ?? 0) }),
            variant: 'info' as const,
          }
      : item.myAnswer === 'maybe'
        ? { label: t('answers.maybe'), variant: 'warning' as const }
        : item.myAnswer === 'no'
          ? { label: t('answers.no'), variant: 'neutral' as const }
          : item.forMe && !past
            ? { label: t('state.notAnswered'), variant: 'outline' as const }
            : null;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'bg-surface flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition-colors',
        selected ? 'border-accent' : 'border-border hover:border-border-strong',
        item.cancelled && 'opacity-70',
      )}
    >
      <DateBlock iso={item.startsAt} muted={past || item.cancelled} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span
          className={cn('font-display text-base font-semibold', item.cancelled && 'line-through')}
        >
          {item.title}
        </span>
        <span className="text-muted text-sm">
          {time(item.startsAt)} – {time(item.endsAt)} ·{' '}
          {placeOf(item, t('online'), (n) => t('office', { name: n }))}
        </span>
        <span className="text-subtle text-xs">{counts}</span>
      </span>
      {mine ? (
        <Badge size="sm" variant={mine.variant}>
          {mine.label}
        </Badge>
      ) : null}
    </button>
  );
}
