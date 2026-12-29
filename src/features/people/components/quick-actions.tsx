'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { toast } from '@kineticui/ui';
import { ChatIcon, HeartIcon, MailIcon, VideoIcon } from '@kineticui/icons';
import { ChatAppLogo, MeetingLogo } from '@/shared/icons/brands';
import { ROUTES } from '@/shared/constants/routes';
import type { ProfileDetails } from '../schemas/people.schema';

const BUTTON =
  'border-border-strong bg-surface/70 hover:bg-surface-raised flex h-10 items-center gap-2 rounded-xl border px-3.5 text-sm transition-colors';

interface QuickActionsProps {
  employeeId: string;
  email: string;
  details: ProfileDetails;
}

/** On a colleague's profile: the fastest ways to reach them, and to thank them. */
export function QuickActions({ employeeId, email, details }: QuickActionsProps) {
  const t = useTranslations('people.actions');
  const tc = useTranslations('people.card');
  const { chatApp, chatHandle, meetingUrl } = details;

  // Chat apps have no portable "open a DM with @handle" link, so the button copies the handle.
  async function copyHandle(app: string, handle: string) {
    try {
      await navigator.clipboard.writeText(handle);
      toast.success(t('copied', { app, handle }));
    } catch {
      toast.error(t('copyFailed'));
    }
  }

  return (
    <>
      {chatApp && chatHandle ? (
        <button
          type="button"
          className={BUTTON}
          title={t('copyHandle', { handle: chatHandle })}
          onClick={() => copyHandle(tc(`chatApps.${chatApp}`), chatHandle)}
        >
          <ChatAppLogo app={chatApp} size={15} fallback={<ChatIcon size={15} aria-hidden />} />{' '}
          {tc(`chatApps.${chatApp}`)}
        </button>
      ) : null}
      <a href={`mailto:${email}`} className={BUTTON}>
        <MailIcon size={15} aria-hidden /> {t('email')}
      </a>
      {meetingUrl ? (
        <a href={meetingUrl} target="_blank" rel="noopener noreferrer" className={BUTTON}>
          <MeetingLogo url={meetingUrl} size={15} fallback={<VideoIcon size={15} aria-hidden />} />{' '}
          {t('meet')}
        </a>
      ) : null}
      <Link
        href={ROUTES.giveKudos(employeeId)}
        className="bg-accent text-accent-foreground flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-opacity hover:opacity-90"
      >
        <HeartIcon size={15} aria-hidden /> {t('giveKudos')}
      </Link>
    </>
  );
}
