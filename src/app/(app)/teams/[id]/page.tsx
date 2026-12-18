import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { TeamScreen } from '@/features/teams';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('teams');
  return { title: t('title') };
}

interface TeamPageProps {
  params: Promise<{ id: string }>;
}

async function TeamForId({ params }: TeamPageProps) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  return <TeamScreen teamId={id} />;
}

export default function TeamPage(props: TeamPageProps) {
  return (
    <Suspense fallback={null}>
      <TeamForId {...props} />
    </Suspense>
  );
}
