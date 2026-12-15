'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import {
  BuildingIcon,
  ChatIcon,
  ClockIcon,
  ExternalLinkIcon,
  HomeIcon,
  MailIcon,
  PhoneIcon,
  VideoIcon,
} from '@kineticui/icons';
import { firstName } from '@/shared/utils/string.utils';
import type { ProfileDetails } from '../schemas/people.schema';
import { LocalTime } from './local-time';
import { ProfilePhoto } from './profile-photo';

const LINK_ORDER = ['linkedin', 'github', 'x', 'website'] as const;

interface ProfileHeaderProps {
  employeeId: string;
  name: string;
  title: string;
  email: string;
  department: string;
  location: string;
  details: ProfileDetails;
  /** Top-right slot: the ✎ buttons in 34D. */
  actions?: ReactNode;
}

function InfoItem({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2 text-sm">
      <span className="text-subtle shrink-0 [&_svg]:size-4" aria-hidden>
        {icon}
      </span>
      <span className="sr-only">{label}: </span>
      <span className="min-w-0 truncate">{children}</span>
    </div>
  );
}

export function ProfileHeader({
  employeeId,
  name,
  title,
  email,
  department,
  location,
  details,
  actions,
}: ProfileHeaderProps) {
  const t = useTranslations('people.card');
  const goesBy =
    details.preferredName && details.preferredName !== firstName(name)
      ? details.preferredName
      : null;
  const links = LINK_ORDER.flatMap((key) => {
    const url = details.links[key];
    return url ? [{ key, url }] : [];
  });

  return (
    <section className="border-border bg-surface flex flex-col gap-5 rounded-2xl border p-6 sm:flex-row">
      <ProfilePhoto
        employeeId={employeeId}
        name={name}
        photoVersion={details.photoVersion}
        editable={details.isMe}
      />

      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="font-display flex flex-wrap items-baseline gap-x-2 text-2xl font-semibold tracking-tight">
              {name}
              {goesBy ? (
                <span className="text-muted text-sm font-normal">
                  {t('goesBy', { name: goesBy })}
                </span>
              ) : null}
              {details.pronouns ? (
                <span className="bg-surface-raised text-muted rounded-full px-2.5 py-0.5 text-xs font-normal">
                  {details.pronouns}
                </span>
              ) : null}
            </h1>
            <p className="text-muted">{title}</p>
            {details.bio ? <p className="mt-1.5 text-sm">{details.bio}</p> : null}
            <p className="text-subtle mt-2 text-xs">
              {department} · {location}
            </p>
          </div>
          {actions}
        </div>

        <div className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {details.homeCity ? (
            <InfoItem icon={<HomeIcon />} label={t('home')}>
              {details.homeCity}
            </InfoItem>
          ) : null}
          <InfoItem icon={<BuildingIcon />} label={t('office')}>
            {location}
            {details.desk ? ` · ${t('desk', { desk: details.desk })}` : ''}
          </InfoItem>
          <InfoItem icon={<ClockIcon />} label={t('localTime')}>
            <LocalTime timeZone={details.officeTimeZone} />
          </InfoItem>
          {details.phone ? (
            <InfoItem icon={<PhoneIcon />} label={t('phone')}>
              <a href={`tel:${details.phone.replace(/[^\d+]/g, '')}`} className="hover:underline">
                {details.phone}
              </a>
            </InfoItem>
          ) : null}
          <InfoItem icon={<MailIcon />} label={t('email')}>
            <a href={`mailto:${email}`} className="hover:underline">
              {email}
            </a>
          </InfoItem>
          {details.chatApp && details.chatHandle ? (
            <InfoItem icon={<ChatIcon />} label={t('chat')}>
              <span className="text-muted">{t(`chatApps.${details.chatApp}`)}</span>{' '}
              {details.chatHandle}
            </InfoItem>
          ) : null}
          {details.meetingUrl ? (
            <InfoItem icon={<VideoIcon />} label={t('meeting')}>
              <a
                href={details.meetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent hover:underline"
              >
                {t('joinMeeting')}
              </a>
            </InfoItem>
          ) : null}
        </div>

        {links.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {links.map(({ key, url }) => (
              <li key={key}>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="border-border hover:border-accent/50 flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs"
                >
                  {t(`links.${key}`)} <ExternalLinkIcon size={12} />
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
