import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { firstName } from '@/shared/utils/string.utils';
import { TODAY_AVATAR_STATUS } from '../constants/people.constants';
import type { ProfileDetails, WeekDay } from '../schemas/people.schema';
import { ProfilePhoto } from './profile-photo';
import { TodayPill } from './today-pill';

interface ProfileIdentityProps {
  employeeId: string;
  name: string;
  title: string;
  details: ProfileDetails;
  /** Today's status, once the overview has loaded (null at weekends). */
  today: WeekDay | null;
  /** Right-hand buttons: quick actions for a colleague, edit for yourself. */
  actions: ReactNode;
}

/** Photo, name and headline, pulled up over the cover. */
export function ProfileIdentity({
  employeeId,
  name,
  title,
  details,
  today,
  actions,
}: ProfileIdentityProps) {
  const t = useTranslations('people.card');
  const goesBy =
    details.preferredName && details.preferredName !== firstName(name)
      ? details.preferredName
      : null;

  return (
    // Only the photo rises into the cover. Name and buttons start just below its edge, so the
    // cover line never runs through the text, and the buttons line up with the name.
    <div className="relative flex flex-wrap items-start gap-x-5 gap-y-3">
      <div className="-mt-16">
        <ProfilePhoto
          employeeId={employeeId}
          name={name}
          photoVersion={details.photoVersion}
          editable={details.isMe}
          status={today ? TODAY_AVATAR_STATUS[today.status] : undefined}
        />
      </div>

      <div className="flex min-w-[260px] flex-1 flex-col gap-1 pt-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{name}</h1>
          {details.pronouns ? (
            <span className="border-border bg-surface-raised text-muted rounded-full border px-2.5 py-0.5 text-xs">
              {details.pronouns}
            </span>
          ) : null}
          {today ? <TodayPill day={today} /> : null}
        </div>
        <p className="text-[15px]">
          {title}
          {goesBy ? <span className="text-subtle"> · {t('goesBy', { name: goesBy })}</span> : null}
        </p>
        {details.bio ? <p className="text-muted text-sm">{details.bio}</p> : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-4">{actions}</div>
    </div>
  );
}
