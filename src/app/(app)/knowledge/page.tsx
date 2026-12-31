import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { KnowledgeScreen } from '@/features/knowledge';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('knowledge');
  return { title: t('title') };
}

export default function KnowledgePage() {
  return (
    <Suspense fallback={null}>
      <KnowledgeScreen />
    </Suspense>
  );
}
