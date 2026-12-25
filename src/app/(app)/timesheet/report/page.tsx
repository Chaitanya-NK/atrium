import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import {
  TIMESHEET_REOPEN_ROLES,
  TIMESHEET_REPORT_ROLES,
  TimesheetReportScreen,
} from '@/features/timesheets';
import { getSession } from '@/server/auth/get-session';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('timesheets');
  return { title: t('report.title') };
}

async function ForRoles() {
  await connection();
  const session = await getSession();
  if (!session || !TIMESHEET_REPORT_ROLES.some((role) => session.roles.includes(role))) notFound();
  return (
    <TimesheetReportScreen
      today={todayIn(APP_TIME_ZONE)}
      canReopen={TIMESHEET_REOPEN_ROLES.some((role) => session.roles.includes(role))}
    />
  );
}

export default function TimesheetReportPage() {
  return (
    <Suspense fallback={null}>
      <ForRoles />
    </Suspense>
  );
}
