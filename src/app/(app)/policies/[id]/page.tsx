import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { PolicyScreen } from '@/features/policies';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('policies');
  return { title: t('title') };
}

async function ForEveryone({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const session = await getSession();
  const id = z.uuid().safeParse((await params).id);
  if (!session || !id.success) notFound();
  return <PolicyScreen policyId={id.data} />;
}

export default function PolicyPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <ForEveryone params={params} />
    </Suspense>
  );
}
