import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { MyAssetsScreen } from '@/features/assets';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('assets');
  return { title: t('mine.title') };
}

async function ForToday() {
  await connection();
  return <MyAssetsScreen today={todayIn(APP_TIME_ZONE)} />;
}

export default function MyAssetsPage() {
  return (
    <Suspense fallback={null}>
      <ForToday />
    </Suspense>
  );
}
