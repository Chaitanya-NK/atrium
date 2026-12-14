import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { LeavesScreen } from '@/features/leave';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { currentYearIn } from '@/shared/utils/date.utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('leave');
  return { title: t('title') };
}

async function LeavesForToday() {
  await connection();
  return <LeavesScreen initialYear={currentYearIn(APP_TIME_ZONE)} />;
}

export default function LeavesPage() {
  return (
    <Suspense fallback={null}>
      <LeavesForToday />
    </Suspense>
  );
}
