import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { HelpdeskReportScreen, REPORT_ROLES } from '@/features/helpdesk';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('helpdesk.report');
  return { title: t('title') };
}

async function ForRoles() {
  await connection();
  const session = await getSession();
  if (!session || !REPORT_ROLES.some((role) => session.roles.includes(role))) notFound();
  return <HelpdeskReportScreen />;
}

export default function HelpdeskReportPage() {
  return (
    <Suspense fallback={null}>
      <ForRoles />
    </Suspense>
  );
}
