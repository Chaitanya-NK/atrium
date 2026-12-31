import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { CONCERN_HANDLER_ROLES, HandlerCaseScreen } from '@/features/concerns';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('concerns.inbox');
  return { title: t('title') };
}

async function ForCase({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const session = await getSession();
  if (!z.uuid().safeParse(id).success) notFound();
  if (!session || !CONCERN_HANDLER_ROLES.some((r) => session.roles.includes(r))) notFound();
  return <HandlerCaseScreen id={id} />;
}

export default function HandlerCasePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <ForCase params={params} />
    </Suspense>
  );
}
