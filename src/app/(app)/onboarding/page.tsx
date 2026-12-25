import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { OnboardingScreen } from '@/features/onboarding';
import { getSession } from '@/server/auth/get-session';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('onboarding');
  return { title: t('title') };
}

/** Everyone may open it: HR gets the board, the rest their own tasks (often none). */
async function ForEveryone() {
  await connection();
  const session = await getSession();
  if (!session) notFound();
  return <OnboardingScreen today={todayIn(APP_TIME_ZONE)} />;
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={null}>
      <ForEveryone />
    </Suspense>
  );
}
