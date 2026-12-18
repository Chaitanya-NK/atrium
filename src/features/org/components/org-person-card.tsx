'use client';

import { useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { PersonAvatar } from '@/features/people';
import { TodayStatus } from '../enums/org.enums';
import type { OrgPerson } from '../schemas/org.schema';

interface OrgPersonCardProps {
  person: OrgPerson;
  reportCount: number;
  /** The person whose details are showing. */
  selected: boolean;
  /** Opened: their reports show in the row below. */
  open: boolean;
  isMe: boolean;
  onSelect: () => void;
}

/** One person on the org chart. Clicking opens their reports in the next row. */
export function OrgPersonCard({
  person,
  reportCount,
  selected,
  open,
  isMe,
  onSelect,
}: OrgPersonCardProps) {
  const t = useTranslations('org.chart');
  const away = person.today.status !== TodayStatus.Working;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-expanded={reportCount > 0 ? open : undefined}
      className={cn(
        'flex h-full w-[142px] flex-col items-center gap-2 rounded-xl border px-2 py-3 text-center transition-colors',
        'focus-visible:outline-accent focus-visible:outline-2 focus-visible:outline-offset-2',
        selected
          ? 'border-accent bg-accent-soft'
          : open
            ? 'border-border-strong bg-surface-raised'
            : 'border-border bg-background hover:bg-surface-raised',
      )}
    >
      <PersonAvatar
        id={person.id}
        name={person.name}
        photoVersion={person.photoVersion}
        size="sm"
        status={away ? 'away' : undefined}
      />
      <span className="flex max-w-full flex-col items-center">
        <span className="text-[13px] leading-tight font-semibold">{person.name}</span>
        <span className="text-subtle mt-0.5 text-[11px] leading-snug">{person.title}</span>
        <span
          className={cn(
            'mt-1 text-[11px]',
            reportCount > 0 ? 'text-accent-soft-foreground' : 'text-subtle',
          )}
        >
          {isMe ? t('you') + ' · ' : ''}
          {reportCount > 0 ? t('reports', { count: reportCount }) : t('noReports')}
        </span>
      </span>
    </button>
  );
}
