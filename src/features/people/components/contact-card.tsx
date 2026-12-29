import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { ChatIcon, ExternalLinkIcon, MailIcon, PhoneIcon, VideoIcon } from '@kineticui/icons';
import { ChatAppLogo, LinkLogo, MeetingLogo } from '@/shared/icons/brands';
import type { ProfileDetails } from '../schemas/people.schema';
import { ProfileSectionCard } from './profile-section-card';

const LINK_ORDER = ['linkedin', 'github', 'x', 'website'] as const;

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 text-sm">
      <span aria-hidden className="text-subtle [&_svg]:size-4">
        {icon}
      </span>
      <span className="text-muted">{label}</span>
      <span className="ml-auto min-w-0 truncate text-right">{children}</span>
    </div>
  );
}

/** Every way to reach someone, plus their links. */
export function ContactCard({ email, details }: { email: string; details: ProfileDetails }) {
  const t = useTranslations('people.card');
  const links = LINK_ORDER.flatMap((key) => {
    const url = details.links[key];
    return url ? [{ key, url }] : [];
  });

  return (
    <ProfileSectionCard title={t('contact')}>
      {details.chatApp && details.chatHandle ? (
        <Row
          icon={<ChatAppLogo app={details.chatApp} fallback={<ChatIcon />} />}
          label={t(`chatApps.${details.chatApp}`)}
        >
          {details.chatHandle}
        </Row>
      ) : null}
      <Row icon={<MailIcon />} label={t('email')}>
        <a href={`mailto:${email}`} className="hover:underline">
          {email}
        </a>
      </Row>
      {details.phone ? (
        <Row icon={<PhoneIcon />} label={t('phone')}>
          <a
            href={`tel:${details.phone.replace(/[^\d+]/g, '')}`}
            className="font-mono text-xs hover:underline"
          >
            {details.phone}
          </a>
        </Row>
      ) : null}
      {details.meetingUrl ? (
        <Row
          icon={<MeetingLogo url={details.meetingUrl} fallback={<VideoIcon />} />}
          label={t('meeting')}
        >
          <a
            href={details.meetingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent hover:underline"
          >
            {t('join')}
          </a>
        </Row>
      ) : null}

      {links.length > 0 ? (
        <ul className="border-border flex flex-wrap gap-2 border-t pt-3.5">
          {links.map(({ key, url }) => (
            <li key={key}>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="border-border bg-surface-raised hover:border-accent/50 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs"
              >
                <LinkLogo link={key} size={13} />
                {t(`links.${key}`)} <ExternalLinkIcon size={12} aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </ProfileSectionCard>
  );
}
