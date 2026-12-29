import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { LeavingScreen } from '@/features/exits';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('exits.leaving');
  return { title: t('title') };
}

async function ForTheLeaver() {
  await connection();
  const session = await getSession();
  if (!session) notFound();
  return <LeavingScreen />;
}

export default function LeavingPage() {
  return (
    <Suspense fallback={null}>
      <ForTheLeaver />
    </Suspense>
  );
}
