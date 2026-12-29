import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { EXITS_INSIGHTS_ROLES, EXITS_MANAGE_ROLES, ExitInsightsScreen } from '@/features/exits';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('exits.insights');
  return { title: t('title') };
}

async function ForLeadership() {
  await connection();
  const session = await getSession();
  if (!session || !EXITS_INSIGHTS_ROLES.some((role) => session.roles.includes(role))) {
    notFound();
  }
  // Quotes and the HR view need exits.manage; the database checks it again.
  const canSeeAnswers = EXITS_MANAGE_ROLES.some((role) => session.roles.includes(role));
  return <ExitInsightsScreen canSeeAnswers={canSeeAnswers} />;
}

export default function ExitInsightsPage() {
  return (
    <Suspense fallback={null}>
      <ForLeadership />
    </Suspense>
  );
}
