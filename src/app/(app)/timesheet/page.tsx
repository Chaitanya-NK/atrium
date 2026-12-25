import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { TimesheetScreen } from '@/features/timesheets';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('timesheets');
  return { title: t('title') };
}

async function ForToday() {
  await connection();
  return <TimesheetScreen today={todayIn(APP_TIME_ZONE)} />;
}

export default function TimesheetPage() {
  return (
    <Suspense fallback={null}>
      <ForToday />
    </Suspense>
  );
}
