import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { ManagePoliciesScreen, POLICIES_MANAGE_ROLES } from '@/features/policies';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('policies.manage');
  return { title: t('title') };
}

async function ForHr() {
  await connection();
  const session = await getSession();
  if (!session || !POLICIES_MANAGE_ROLES.some((role) => session.roles.includes(role))) {
    notFound();
  }
  return <ManagePoliciesScreen />;
}

export default function ManagePoliciesPage() {
  return (
    <Suspense fallback={null}>
      <ForHr />
    </Suspense>
  );
}
