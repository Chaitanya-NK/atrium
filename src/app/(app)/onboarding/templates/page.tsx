import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { ONBOARDING_MANAGE_ROLES, TemplatesScreen } from '@/features/onboarding';
import { getSession } from '@/server/auth/get-session';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('onboarding.templates');
  return { title: t('title') };
}

async function ForHr() {
  await connection();
  const session = await getSession();
  if (!session || !ONBOARDING_MANAGE_ROLES.some((role) => session.roles.includes(role))) {
    notFound();
  }
  return <TemplatesScreen today={todayIn(APP_TIME_ZONE)} />;
}

export default function TemplatesPage() {
  return (
    <Suspense fallback={null}>
      <ForHr />
    </Suspense>
  );
}
