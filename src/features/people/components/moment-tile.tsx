import type { ReactNode } from 'react';
import Link from 'next/link';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { ChatIcon, HeartIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { firstName } from '@/shared/utils/string.utils';
import { ProfileMomentSlot } from '../enums/profile.enums';
import type { ProfileMoment } from '../schemas/people.schema';

const bold = (chunks: ReactNode) => <b className="font-semibold">{chunks}</b>;
const TEXT = 'line-clamp-4 text-[13px] leading-relaxed';

/** One moment on a profile: a post, a kudos they received (highlighted), or one they gave. */
export function MomentTile({ moment }: { moment: ProfileMoment }) {
  const t = useTranslations('people.recent');
  const format = useFormatter();
  const now = useNow();
  const when = format.relativeTime(new Date(moment.createdAt), now);
  const received = moment.slot === ProfileMomentSlot.KudosReceived;

  return (
    <li>
      <Link
        href={ROUTES.moment(moment.id)}
        className={cn(
          'flex h-full flex-col gap-2 rounded-xl border p-3.5 transition-colors',
          received
            ? 'border-accent bg-accent-soft hover:bg-accent-soft/80'
            : 'border-border bg-background hover:bg-surface-raised',
        )}
      >
        {(() => {
          switch (moment.slot) {
            case ProfileMomentSlot.Post:
              return (
                <>
                  <span className="text-subtle text-[11px]">{t('posted', { when })}</span>
                  <p className={TEXT}>{moment.body}</p>
                  <span className="text-subtle mt-auto flex items-center gap-3 text-xs">
                    <span className="flex items-center gap-1">
                      <HeartIcon size={13} aria-hidden /> {moment.likeCount}
                    </span>
                    <span className="flex items-center gap-1">
                      <ChatIcon size={13} aria-hidden /> {moment.commentCount}
                    </span>
                  </span>
                </>
              );
            case ProfileMomentSlot.KudosReceived:
              return (
                <>
                  <span className="text-accent-soft-foreground text-[11px] font-semibold tracking-wide uppercase">
                    {t('kudosReceived', { value: moment.kudosValueName ?? '' })}
                  </span>
                  <p className={TEXT}>
                    {t.rich('from', { name: firstName(moment.author.name), b: bold })} {moment.body}
                  </p>
                  <span className="text-subtle mt-auto text-xs">{when}</span>
                </>
              );
            case ProfileMomentSlot.KudosGiven:
              return (
                <>
                  <span className="text-subtle text-[11px]">{t('kudosGiven', { when })}</span>
                  <p className={TEXT}>
                    {t.rich('to', { name: moment.kudosTo?.name ?? '', b: bold })} {moment.body}
                  </p>
                  <span className="text-subtle mt-auto text-xs">{moment.kudosValueName}</span>
                </>
              );
          }
        })()}
      </Link>
    </li>
  );
}
