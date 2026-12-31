import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { EventsScreen } from '@/features/events';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('events');
  return { title: t('title') };
}

export default function EventsPage() {
  return (
    <Suspense fallback={null}>
      <EventsScreen />
    </Suspense>
  );
}
