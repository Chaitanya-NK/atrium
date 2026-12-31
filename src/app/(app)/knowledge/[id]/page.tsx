import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { EntryScreen } from '@/features/knowledge';

interface EntryPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('knowledge');
  return { title: t('title') };
}

async function Entry({ params }: EntryPageProps) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  return <EntryScreen id={id} />;
}

export default function EntryPage(props: EntryPageProps) {
  return (
    <Suspense fallback={null}>
      <Entry {...props} />
    </Suspense>
  );
}
