import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ReportConcernScreen } from '@/features/concerns';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('concerns.new');
  return { title: t('title') };
}

export default function ReportConcernPage() {
  return (
    <Suspense fallback={null}>
      <ReportConcernScreen />
    </Suspense>
  );
}
