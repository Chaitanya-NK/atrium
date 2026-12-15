import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AcceptInviteScreen, type InviteSummary } from '@/features/auth';
import { checkInvite } from '@/server/auth/invite';
import { LINK_TOKEN_PATTERN } from '@/shared/constants/auth.constants';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('acceptInvite');
  // The token is in this page's URL: never send it to another site as a Referer.
  return { title: t('title'), referrer: 'no-referrer' };
}

interface AcceptInvitePageProps {
  searchParams: Promise<{ token?: string | string[] }>;
}

/** Checks the link on the server first, so a dead link says so before anyone types. */
async function AcceptFromLink({ searchParams }: AcceptInvitePageProps) {
  const { token } = await searchParams;
  const value = typeof token === 'string' && LINK_TOKEN_PATTERN.test(token) ? token : '';
  const details = value ? await checkInvite(value) : null;
  const invite: InviteSummary | null = details
    ? { ...details, expiresAt: details.expiresAt.toISOString() }
    : null;
  return <AcceptInviteScreen token={value} invite={invite} />;
}

export default function AcceptInvitePage(props: AcceptInvitePageProps) {
  return (
    <Suspense fallback={null}>
      <AcceptFromLink {...props} />
    </Suspense>
  );
}
