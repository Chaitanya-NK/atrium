import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { SURVEY_MANAGE_ROLES, SurveyFormScreen } from '@/features/surveys';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('surveys');
  return { title: t('form.newTitle') };
}

async function ForManagers() {
  await connection();
  const session = await getSession();
  if (!session || !SURVEY_MANAGE_ROLES.some((role) => session.roles.includes(role))) notFound();
  return <SurveyFormScreen id={null} />;
}

export default function NewSurveyPage() {
  return (
    <Suspense fallback={null}>
      <ForManagers />
    </Suspense>
  );
}
