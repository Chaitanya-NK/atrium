import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { MyBookingsScreen } from '@/features/booking';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('booking.my');
  return { title: t('title') };
}

export default function MyBookingsPage() {
  return (
    <Suspense fallback={null}>
      <MyBookingsScreen />
    </Suspense>
  );
}
