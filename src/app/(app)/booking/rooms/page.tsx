import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { RoomBookingScreen } from '@/features/booking';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('booking.rooms');
  return { title: t('title') };
}

export default function RoomBookingPage() {
  return (
    <Suspense fallback={null}>
      <RoomBookingScreen />
    </Suspense>
  );
}
