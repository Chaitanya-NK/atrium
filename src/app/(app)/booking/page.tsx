import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { DeskBookingScreen } from '@/features/booking';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('booking');
  return { title: t('title') };
}

export default function BookingPage() {
  return (
    <Suspense fallback={null}>
      <DeskBookingScreen />
    </Suspense>
  );
}
