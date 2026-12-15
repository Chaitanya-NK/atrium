import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronLeftIcon, ClockIcon } from '@kineticui/icons';
import { cn } from '@kineticui/core';
import { ROUTES } from '@/shared/constants/routes';
import { PROFILE_CONTAINER_CLASS } from '../constants/people.constants';
import { LocalTime } from './local-time';

interface ProfileCoverProps {
  officeName: string;
  officeTimeZone: string;
}

/** The banner across the top of a profile: back link and the person's local time. */
export function ProfileCover({ officeName, officeTimeZone }: ProfileCoverProps) {
  const t = useTranslations('people.profile');
  return (
    <div className="border-border bg-surface relative h-44 overflow-hidden border-b sm:h-48">
      {/* Decoration only: a dot grid and two rings in the accent colours. */}
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(var(--color-accent-soft)_1px,transparent_1px)] [background-size:18px_18px]"
      />
      <div
        aria-hidden
        className="border-accent/35 absolute -top-28 right-32 size-90 rounded-full border"
      />
      <div
        aria-hidden
        className="border-info/30 absolute -top-8 -right-10 size-56 rounded-full border"
      />

      {/* Same column as the page below, so the back link and the photo share a left edge. */}
      <div
        className={cn(PROFILE_CONTAINER_CLASS, 'relative flex items-start justify-between pt-5')}
      >
        <Link
          href={ROUTES.people}
          className="text-muted hover:text-foreground flex items-center gap-1 text-sm"
        >
          <ChevronLeftIcon size={15} /> {t('back')}
        </Link>

        <span className="border-border bg-background/60 text-muted flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs backdrop-blur">
          <ClockIcon size={13} aria-hidden />
          {t.rich('localTimeIn', {
            time: () => <LocalTime timeZone={officeTimeZone} />,
            place: officeName,
          })}
        </span>
      </div>
    </div>
  );
}
