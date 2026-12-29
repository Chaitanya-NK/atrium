import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { EXITS_MANAGE_ROLES, LetterTemplatesScreen } from '@/features/exits';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('exits.templates');
  return { title: t('title') };
}

async function ForHr() {
  await connection();
  const session = await getSession();
  if (!session || !EXITS_MANAGE_ROLES.some((role) => session.roles.includes(role))) {
    notFound();
  }
  return <LetterTemplatesScreen />;
}

export default function LetterTemplatesPage() {
  return (
    <Suspense fallback={null}>
      <ForHr />
    </Suspense>
  );
}
