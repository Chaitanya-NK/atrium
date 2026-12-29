import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { SettingsScreen } from '@/features/notifications';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings');
  return { title: t('title') };
}

/** Times are relative to now, so this renders on each visit. */
async function OnEachVisit() {
  await connection();
  return <SettingsScreen />;
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <OnEachVisit />
    </Suspense>
  );
}
