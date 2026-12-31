import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { SURVEY_MANAGE_ROLES, SurveyResultsScreen } from '@/features/surveys';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('surveys');
  return { title: t('results.title') };
}

async function ForManagers({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const [session, { id }] = await Promise.all([getSession(), params]);
  if (!z.uuid().safeParse(id).success) notFound();
  if (!session || !SURVEY_MANAGE_ROLES.some((role) => session.roles.includes(role))) notFound();
  return <SurveyResultsScreen id={id} />;
}

export default function SurveyResultsPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <ForManagers params={params} />
    </Suspense>
  );
}
