import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { NotificationsScreen } from '@/features/notifications';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('notifications');
  return { title: t('title') };
}

/** Times are relative to now, so this renders on each visit. */
async function OnEachVisit() {
  await connection();
  return <NotificationsScreen />;
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <OnEachVisit />
    </Suspense>
  );
}
