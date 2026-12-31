import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { FollowCaseScreen } from '@/features/concerns';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('concerns.follow');
  return { title: t('title') };
}

export default function FollowCasePage() {
  return (
    <Suspense fallback={null}>
      <FollowCaseScreen />
    </Suspense>
  );
}
