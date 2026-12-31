import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { EntryFormScreen } from '@/features/knowledge';

interface EditPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('knowledge.form');
  return { title: t('editPageTitle') };
}

async function Edit({ params }: EditPageProps) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  // The space and kind come from the entry itself.
  return <EntryFormScreen id={id} space="it" kind="article" />;
}

export default function EditEntryPage(props: EditPageProps) {
  return (
    <Suspense fallback={null}>
      <Edit {...props} />
    </Suspense>
  );
}
