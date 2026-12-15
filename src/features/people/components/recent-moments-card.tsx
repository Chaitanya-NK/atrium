import type { ReactNode } from 'react';
import Link from 'next/link';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { ChatIcon, HeartIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { firstName } from '@/shared/utils/string.utils';
import { ProfileMomentSlot } from '../enums/profile.enums';
import type { ProfileMoment } from '../schemas/people.schema';
import { ProfileSectionCard } from './profile-section-card';

const bold = (chunks: ReactNode) => <b className="font-semibold">{chunks}</b>;

function Tile({
  moment,
  highlight,
  children,
}: {
  moment: ProfileMoment;
  highlight?: boolean;
  children: ReactNode;
}) {
  return (
    <li>
      <Link
        href={ROUTES.moment(moment.id)}
        className={cn(
          'flex h-full flex-col gap-2 rounded-xl border p-3.5 transition-colors',
          highlight
            ? 'border-accent bg-accent-soft hover:bg-accent-soft/80'
            : 'border-border bg-background hover:bg-surface-raised',
        )}
      >
        {children}
      </Link>
    </li>
  );
}

interface RecentMomentsCardProps {
  moments: ProfileMoment[];
  isMe: boolean;
}

/** Their latest post, the latest kudos they received, and the latest they gave. */
export function RecentMomentsCard({ moments, isMe }: RecentMomentsCardProps) {
  const t = useTranslations('people.recent');
  const format = useFormatter();
  const now = useNow();
  const when = (moment: ProfileMoment) => format.relativeTime(new Date(moment.createdAt), now);
  const text = 'line-clamp-4 text-[13px] leading-relaxed';

  return (
    <ProfileSectionCard title={t('title')} icon={<HeartIcon />}>
      {moments.length === 0 ? (
        <p className="text-muted text-sm">{t(isMe ? 'emptyMine' : 'empty')}</p>
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-3">
          {moments.map((moment) => {
            switch (moment.slot) {
              case ProfileMomentSlot.Post:
                return (
                  <Tile key={moment.slot} moment={moment}>
                    <span className="text-subtle text-[11px]">
                      {t('posted', { when: when(moment) })}
                    </span>
                    <p className={text}>{moment.body}</p>
                    <span className="text-subtle mt-auto flex items-center gap-3 text-xs">
                      <span className="flex items-center gap-1">
                        <HeartIcon size={13} aria-hidden /> {moment.likeCount}
                      </span>
                      <span className="flex items-center gap-1">
                        <ChatIcon size={13} aria-hidden /> {moment.commentCount}
                      </span>
                    </span>
                  </Tile>
                );
              case ProfileMomentSlot.KudosReceived:
                return (
                  <Tile key={moment.slot} moment={moment} highlight>
                    <span className="text-accent-soft-foreground text-[11px] font-semibold tracking-wide uppercase">
                      {t('kudosReceived', { value: moment.kudosValueName ?? '' })}
                    </span>
                    <p className={text}>
                      {t.rich('from', { name: firstName(moment.author.name), b: bold })}{' '}
                      {moment.body}
                    </p>
                    <span className="text-subtle mt-auto text-xs">{when(moment)}</span>
                  </Tile>
                );
              case ProfileMomentSlot.KudosGiven:
                return (
                  <Tile key={moment.slot} moment={moment}>
                    <span className="text-subtle text-[11px]">
                      {t('kudosGiven', { when: when(moment) })}
                    </span>
                    <p className={text}>
                      {t.rich('to', { name: moment.kudosTo?.name ?? '', b: bold })} {moment.body}
                    </p>
                    <span className="text-subtle mt-auto text-xs">{moment.kudosValueName}</span>
                  </Tile>
                );
            }
          })}
        </ul>
      )}
    </ProfileSectionCard>
  );
}
