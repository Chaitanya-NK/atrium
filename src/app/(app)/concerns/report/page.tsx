import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { CONCERN_REPORT_ROLES, ConcernsReportScreen } from '@/features/concerns';
import { getSession } from '@/server/auth/get-session';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { currentYearIn } from '@/shared/utils/date.utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('concerns.report');
  return { title: t('title') };
}

async function ForLeaders() {
  await connection();
  const session = await getSession();
  if (!session || !CONCERN_REPORT_ROLES.some((r) => session.roles.includes(r))) notFound();
  return <ConcernsReportScreen thisYear={currentYearIn(APP_TIME_ZONE)} />;
}

export default function ConcernsReportPage() {
  return (
    <Suspense fallback={null}>
      <ForLeaders />
    </Suspense>
  );
}
