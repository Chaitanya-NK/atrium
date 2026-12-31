import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { BOOKING_MANAGE_ROLES, FloorSetupScreen } from '@/features/booking';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('booking.setup');
  return { title: t('title') };
}

async function ForManagers() {
  await connection();
  const session = await getSession();
  // A friendly gate. The real one is in SQL: every bk_setup / save function checks booking.manage.
  if (!session || !BOOKING_MANAGE_ROLES.some((role) => session.roles.includes(role))) notFound();
  return <FloorSetupScreen />;
}

export default function FloorSetupPage() {
  return (
    <Suspense fallback={null}>
      <ForManagers />
    </Suspense>
  );
}
