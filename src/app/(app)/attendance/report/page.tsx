import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { ATTENDANCE_REPORT_ROLES, AttendanceReportScreen } from '@/features/attendance';
import { getSession } from '@/server/auth/get-session';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('attendance');
  return { title: t('report.title') };
}

async function ForToday() {
  await connection();
  const session = await getSession();
  if (!session || !ATTENDANCE_REPORT_ROLES.some((role) => session.roles.includes(role))) notFound();
  return <AttendanceReportScreen today={todayIn(APP_TIME_ZONE)} />;
}

export default function AttendanceReportPage() {
  return (
    <Suspense fallback={null}>
      <ForToday />
    </Suspense>
  );
}
