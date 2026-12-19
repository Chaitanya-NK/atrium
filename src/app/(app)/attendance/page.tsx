import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { MyAttendanceScreen } from '@/features/attendance';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('attendance');
  return { title: t('title') };
}

async function ForToday() {
  await connection();
  return <MyAttendanceScreen today={todayIn(APP_TIME_ZONE)} />;
}

export default function AttendancePage() {
  return (
    <Suspense fallback={null}>
      <ForToday />
    </Suspense>
  );
}
