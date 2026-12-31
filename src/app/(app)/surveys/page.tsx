import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SurveysScreen } from '@/features/surveys';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('surveys');
  return { title: t('title') };
}

export default function SurveysPage() {
  return (
    <Suspense fallback={null}>
      <SurveysScreen />
    </Suspense>
  );
}
