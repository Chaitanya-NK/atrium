import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { ChecklistScreen, ONBOARDING_MANAGE_ROLES } from '@/features/onboarding';
import { getSession } from '@/server/auth/get-session';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('onboarding');
  return { title: t('title') };
}

interface ChecklistPageProps {
  params: Promise<{ id: string }>;
}

async function ChecklistForId({ params }: ChecklistPageProps) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  await connection();
  const session = await getSession();
  if (!session || !ONBOARDING_MANAGE_ROLES.some((role) => session.roles.includes(role))) {
    notFound();
  }
  return <ChecklistScreen id={id} today={todayIn(APP_TIME_ZONE)} />;
}

export default function ChecklistPage(props: ChecklistPageProps) {
  return (
    <Suspense fallback={null}>
      <ChecklistForId {...props} />
    </Suspense>
  );
}
