'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { AvatarStack } from '@kineticui/ui';
import { cn } from '@kineticui/core';
import { GiftIcon } from '@kineticui/icons';
import { avatarColor } from '@/shared/utils/avatar.utils';
import { addDaysToDateOnly, DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { firstName } from '@/shared/utils/string.utils';
import { CelebrationKind } from '../enums/moment.enums';
import { useToggleWish } from '../hooks/use-moment-rail';
import type { Celebration } from '../schemas/moment.schema';
import type { ComposerDraft } from '../types/moment.types';
import { RailCard } from './rail-card';
import { PersonAvatar } from '@/features/people';

/** The words for each kind of celebration, in one place. */
const COPY = {
  [CelebrationKind.Birthday]: {
    action: 'wish',
    done: 'wished',
    count: 'counts.birthday',
    draft: 'drafts.birthday',
  },
  [CelebrationKind.Anniversary]: {
    action: 'cheer',
    done: 'cheered',
    count: 'counts.anniversary',
    draft: 'drafts.anniversary',
  },
  [CelebrationKind.NewJoiner]: {
    action: 'welcome',
    done: 'welcomed',
    count: 'counts.new_joiner',
    draft: 'drafts.new_joiner',
  },
} as const;

const WISHERS_SHOWN = 3;

interface CelebrationsCardProps {
  celebrations: Celebration[];
  today: string;
  onWrite: (draft: ComposerDraft) => void;
}

export function CelebrationsCard({ celebrations, today, onWrite }: CelebrationsCardProps) {
  const t = useTranslations('moments.rail');
  const format = useFormatter();
  const wish = useToggleWish();
  const tomorrow = addDaysToDateOnly(today, 1);

  function label(c: Celebration): string {
    switch (c.kind) {
      case CelebrationKind.Birthday:
        return t('birthday', { name: c.name });
      case CelebrationKind.Anniversary:
        return t('anniversary', { name: firstName(c.name), years: c.years ?? 0 });
      case CelebrationKind.NewJoiner:
        if (c.onDate === today) return t('joinsToday', { name: firstName(c.name) });
        if (c.onDate === tomorrow) return t('joinsTomorrow', { name: firstName(c.name) });
        return t('joinsOn', {
          name: firstName(c.name),
          date: format.dateTime(parseDateOnly(c.onDate), {
            day: 'numeric',
            month: 'short',
            timeZone: DATE_ONLY_TIME_ZONE,
          }),
        });
    }
  }

  return (
    <RailCard title={t('today')} icon={<GiftIcon size={16} className="text-accent" />}>
      {celebrations.length === 0 ? (
        <p className="text-muted text-[13px]">{t('nothingToday')}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {celebrations.map((c) => {
            const copy = COPY[c.kind];
            return (
              <li key={`${c.kind}-${c.employeeId}`} className="flex items-start gap-2.5">
                <PersonAvatar id={c.employeeId} name={c.name} size="sm" />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="truncate text-[13px] leading-8">{label(c)}</p>
                  <div className="text-muted flex flex-wrap items-center gap-2 text-xs">
                    {c.wishCount > 0 ? (
                      <>
                        <AvatarStack
                          size="sm"
                          max={WISHERS_SHOWN}
                          avatars={c.wishers.map((w) => ({
                            alt: w.name,
                            color: avatarColor(w.id),
                          }))}
                        />
                        <span>{t(copy.count, { count: c.wishCount })}</span>
                      </>
                    ) : null}
                    {c.isMe ? null : (
                      <button
                        type="button"
                        onClick={() =>
                          onWrite({
                            body: t(copy.draft, { name: firstName(c.name), years: c.years ?? 0 }),
                            taggedIds: [c.employeeId],
                          })
                        }
                        className="text-accent hover:underline"
                      >
                        {t('writePost')}
                      </button>
                    )}
                  </div>
                </div>
                {c.isMe ? (
                  <span className="text-muted shrink-0 text-xs leading-8">{t('thatsYou')}</span>
                ) : (
                  <button
                    type="button"
                    aria-pressed={c.wishedByMe}
                    onClick={() => wish.mutate({ employeeId: c.employeeId, kind: c.kind })}
                    className={cn(
                      'h-[30px] shrink-0 rounded-lg border px-2.5 text-xs transition-colors',
                      c.wishedByMe
                        ? 'border-accent bg-accent/15 text-accent'
                        : 'border-border hover:bg-surface-raised',
                    )}
                  >
                    {t(c.wishedByMe ? copy.done : copy.action)}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </RailCard>
  );
}
