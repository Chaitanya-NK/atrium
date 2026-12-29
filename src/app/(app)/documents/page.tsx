import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { MyDocumentsScreen } from '@/features/documents';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('documents');
  return { title: t('title') };
}

async function ForEveryone() {
  await connection();
  const session = await getSession();
  if (!session) notFound();
  return <MyDocumentsScreen />;
}

export default function MyDocumentsPage() {
  return (
    <Suspense fallback={null}>
      <ForEveryone />
    </Suspense>
  );
}
