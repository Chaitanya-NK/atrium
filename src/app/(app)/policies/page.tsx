import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { PoliciesScreen } from '@/features/policies';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('policies');
  return { title: t('title') };
}

async function ForEveryone() {
  await connection();
  const session = await getSession();
  if (!session) notFound();
  return <PoliciesScreen />;
}

export default function PoliciesPage() {
  return (
    <Suspense fallback={null}>
      <ForEveryone />
    </Suspense>
  );
}
