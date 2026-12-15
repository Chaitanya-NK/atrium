'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button, Skeleton } from '@kineticui/ui';
import { ExternalLinkIcon, PhoneIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { useProfileAbout } from '../hooks/use-my-profile';

const LINK_ORDER = ['linkedin', 'github', 'x', 'website'] as const;

export function ProfileAboutCard({ employeeId }: { employeeId: string }) {
  const t = useTranslations('people.about');
  const about = useProfileAbout(employeeId);

  if (about.isPending) return <Skeleton className="h-32 rounded-2xl" />;
  if (!about.data) return null;

  const { isMe, phone, pronouns, bio, links } = about.data;
  const presentLinks = LINK_ORDER.flatMap((key) => {
    const url = links[key];
    return url ? [{ key, url }] : [];
  });
  const isEmpty = !phone && !pronouns && !bio && presentLinks.length === 0;

  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
      <div className="flex items-center gap-3">
        <h2 className="text-[15px] font-semibold">{t('title')}</h2>
        {pronouns ? (
          <span className="bg-surface-raised text-muted rounded-full px-2.5 py-0.5 text-xs">
            {pronouns}
          </span>
        ) : null}
        {isMe ? (
          <Link href={ROUTES.editProfile} className="ml-auto">
            <Button variant="outline" size="sm">
              {t('editProfile')}
            </Button>
          </Link>
        ) : null}
      </div>

      {isEmpty ? <p className="text-muted text-sm">{isMe ? t('emptyMine') : t('empty')}</p> : null}

      {bio ? <p className="text-sm leading-relaxed whitespace-pre-wrap">{bio}</p> : null}

      {phone ? (
        <a
          href={`tel:${phone.replace(/[^\d+]/g, '')}`}
          className="flex items-center gap-2 text-sm hover:underline"
        >
          <PhoneIcon size={15} className="text-muted" /> {phone}
        </a>
      ) : null}

      {presentLinks.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {presentLinks.map(({ key, url }) => (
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
    </section>
  );
}
