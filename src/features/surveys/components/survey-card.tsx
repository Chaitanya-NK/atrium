'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { CheckCircleIcon, ClockIcon } from '@kineticui/icons';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import type { MineItem } from '../schemas/surveys.schema';

/** A survey in the person's list: waiting (with its closing day) or done. */
export function SurveyCard({
  item,
  selected,
  onSelect,
}: {
  item: MineItem;
  selected: boolean;
  onSelect: () => void;
}) {
  const t = useTranslations('surveys');
  const format = useFormatter();
  const day = format.dateTime(parseDateOnly(item.closesOn), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: DATE_ONLY_TIME_ZONE,
  });
  const waiting = item.open && !item.answered;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'border-border bg-surface flex w-full flex-col items-start gap-1 rounded-2xl border p-4 text-left transition-colors',
        selected ? 'border-accent' : 'hover:border-border-strong',
        !waiting && 'opacity-85',
      )}
    >
      <span className="font-display text-[15px] font-semibold">{item.title}</span>
      {waiting ? (
        <>
          <span className="text-muted text-sm">
            {t('card.questions', {
              count: item.questions,
              minutes: Math.max(1, Math.ceil(item.questions / 2)),
            })}
          </span>
          <span className="text-warning flex items-center gap-1.5 text-xs">
            <ClockIcon size={13} aria-hidden /> {t('card.closes', { day })}
          </span>
        </>
      ) : (
        <span className="text-subtle flex items-center gap-1.5 text-xs">
          <CheckCircleIcon size={13} aria-hidden />
          {item.open ? t('card.answeredOpen') : t('card.answeredClosed', { day })}
        </span>
      )}
    </button>
  );
}
