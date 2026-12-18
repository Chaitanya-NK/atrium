import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { MyTeamScreen } from '@/features/org';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('org.myTeam');
  return { title: t('title') };
}

async function MyTeamForToday() {
  await connection();
  return <MyTeamScreen today={todayIn(APP_TIME_ZONE)} />;
}

export default function MyTeamPage() {
  return (
    <Suspense fallback={null}>
      <MyTeamForToday />
    </Suspense>
  );
}
