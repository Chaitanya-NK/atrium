import { useTranslations } from 'next-intl';
import { HeartIcon } from '@kineticui/icons';
import type { ProfileMoment } from '../schemas/people.schema';
import { MomentTile } from './moment-tile';
import { ProfileSectionCard } from './profile-section-card';

interface RecentMomentsCardProps {
  moments: ProfileMoment[];
  isMe: boolean;
  /** Opens the Activity tab. */
  onShowAll: () => void;
}

/** Their latest post, the latest kudos they received, and the latest they gave. */
export function RecentMomentsCard({ moments, isMe, onShowAll }: RecentMomentsCardProps) {
  const t = useTranslations('people.recent');
  return (
    <ProfileSectionCard
      title={t('title')}
      icon={<HeartIcon />}
      action={
        moments.length > 0 ? (
          <button type="button" onClick={onShowAll} className="text-accent text-xs hover:underline">
            {t('seeAll')}
          </button>
        ) : null
      }
    >
      {moments.length === 0 ? (
        <p className="text-muted text-sm">{t(isMe ? 'emptyMine' : 'empty')}</p>
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-3">
          {moments.map((moment) => (
            <MomentTile key={moment.slot} moment={moment} />
          ))}
        </ul>
      )}
    </ProfileSectionCard>
  );
}
