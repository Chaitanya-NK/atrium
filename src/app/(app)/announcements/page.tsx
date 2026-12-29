import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AnnouncementsScreen } from '@/features/announcements';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('announcements');
  return { title: t('title') };
}

export default function AnnouncementsPage() {
  return (
    <Suspense fallback={null}>
      <AnnouncementsScreen />
    </Suspense>
  );
}
