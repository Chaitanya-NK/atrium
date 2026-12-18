import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { OrgChartScreen } from '@/features/org';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('org.chart');
  return { title: t('title') };
}

export default function OrgChartPage() {
  // Suspense: the screen reads ?person= from the URL.
  return (
    <Suspense fallback={null}>
      <OrgChartScreen />
    </Suspense>
  );
}
