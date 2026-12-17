import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { TeamCalendarScreen } from '@/features/leave';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('teamCalendar');
  return { title: t('title') };
}

async function TeamCalendarForToday() {
  await connection();
  return <TeamCalendarScreen today={todayIn(APP_TIME_ZONE)} />;
}

export default function TeamCalendarPage() {
  return (
    <Suspense fallback={null}>
      <TeamCalendarForToday />
    </Suspense>
  );
}
