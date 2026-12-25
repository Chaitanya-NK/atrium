import { Suspense } from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { WelcomeScreen } from '@/features/onboarding';
import { getSession } from '@/server/auth/get-session';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { ROUTES } from '@/shared/constants/routes';
import { todayIn } from '@/shared/utils/date.utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('onboarding.welcome');
  return { title: t('pageTitle') };
}

async function ForJoiner() {
  await connection();
  const session = await getSession();
  if (!session) redirect(ROUTES.login);
  return <WelcomeScreen today={todayIn(APP_TIME_ZONE)} />;
}

export default function WelcomePage() {
  return (
    <Suspense fallback={null}>
      <ForJoiner />
    </Suspense>
  );
}
