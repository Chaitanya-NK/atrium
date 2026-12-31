import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { MyConcernScreen } from '@/features/concerns';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('concerns.mine');
  return { title: t('title') };
}

async function ForId({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  return <MyConcernScreen id={id} />;
}

export default function MyConcernPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <ForId params={params} />
    </Suspense>
  );
}
