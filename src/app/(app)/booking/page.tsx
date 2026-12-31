import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { BOOKING_MANAGE_ROLES, DeskBookingScreen } from '@/features/booking';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('booking');
  return { title: t('title') };
}

async function ForPerson() {
  await connection();
  const session = await getSession();
  const canManage = BOOKING_MANAGE_ROLES.some((role) => session?.roles.includes(role));
  return <DeskBookingScreen canManage={canManage} />;
}

export default function BookingPage() {
  return (
    <Suspense fallback={null}>
      <ForPerson />
    </Suspense>
  );
}
