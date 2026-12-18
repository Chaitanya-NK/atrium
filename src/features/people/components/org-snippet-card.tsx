import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { AvatarStack } from '@kineticui/ui';
import { cn } from '@kineticui/core';
import { ROUTES } from '@/shared/constants/routes';
import { avatarColor } from '@/shared/utils/avatar.utils';
import { firstName } from '@/shared/utils/string.utils';
import { ORG_REPORTS_SHOWN } from '../constants/people.constants';
import type { PersonCard, ProfileOverview } from '../schemas/people.schema';
import { PersonAvatar, photoSrc } from './person-avatar';
import { ProfileSectionCard } from './profile-section-card';

function Connector() {
  return <span aria-hidden className="bg-border-strong mx-auto h-3.5 w-px" />;
}

function PersonRow({
  person,
  note,
  current,
}: {
  person: PersonCard;
  note: string;
  current?: boolean;
}) {
  const inner = (
    <>
      <PersonAvatar
        id={person.id}
        name={person.name}
        photoVersion={person.photoVersion}
        size="sm"
      />
      <span className="flex min-w-0 flex-col">
        <span className={cn('truncate', current && 'font-semibold')}>{person.name}</span>
        <span className="text-subtle truncate text-[11px]">{note}</span>
      </span>
    </>
  );
  const box = 'flex items-center gap-2.5 rounded-xl border px-3 py-2 text-sm';
  // The person whose profile this is isn't a link: you're already here.
  return current ? (
    <div className={cn(box, 'border-accent bg-accent-soft')} aria-current="page">
      {inner}
    </div>
  ) : (
    <Link
      href={ROUTES.person(person.id)}
      className={cn(box, 'border-border hover:bg-surface-raised')}
    >
      {inner}
    </Link>
  );
}

interface OrgSnippetCardProps {
  person: PersonCard;
  overview: ProfileOverview;
}

/** Three levels of the org chart: manager, this person, their reports. */
export function OrgSnippetCard({ person, overview }: OrgSnippetCardProps) {
  const t = useTranslations('people.org');
  const { manager, reports, reportCount } = overview;

  return (
    <ProfileSectionCard
      title={t('title', { name: firstName(person.name) })}
      action={
        <Link href={ROUTES.orgChartAt(person.id)} className="text-accent text-xs hover:underline">
          {t('openChart')}
        </Link>
      }
    >
      <div className="flex flex-col">
        {manager ? (
          <>
            <PersonRow person={manager} note={t('manager', { title: manager.title })} />
            <Connector />
          </>
        ) : (
          <p className="text-subtle pb-2 text-center text-xs">{t('top')}</p>
        )}

        <PersonRow person={person} note={person.title} current />

        {reportCount > 0 ? (
          <>
            <Connector />
            <div className="border-border flex items-center gap-2.5 rounded-xl border px-3 py-2 text-sm">
              <AvatarStack
                size="sm"
                max={ORG_REPORTS_SHOWN}
                avatars={reports.map((r) => ({
                  src: photoSrc(r.id, r.photoVersion),
                  alt: r.name,
                  color: avatarColor(r.id),
                }))}
              />
              <span>{t('reports', { count: reportCount })}</span>
            </div>
          </>
        ) : null}
      </div>
    </ProfileSectionCard>
  );
}
