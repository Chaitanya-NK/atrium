import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import {
  CONCERN_HANDLER_ROLES,
  CONCERN_REPORT_ROLES,
  ConcernsInboxScreen,
} from '@/features/concerns';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('concerns.inbox');
  return { title: t('title') };
}

async function ForHandlers() {
  await connection();
  const session = await getSession();
  // A friendly gate. The real one is in SQL: rc_can_handle, case by case.
  if (!session || !CONCERN_HANDLER_ROLES.some((r) => session.roles.includes(r))) notFound();
  return (
    <ConcernsInboxScreen canReport={CONCERN_REPORT_ROLES.some((r) => session.roles.includes(r))} />
  );
}

export default function ConcernsInboxPage() {
  return (
    <Suspense fallback={null}>
      <ForHandlers />
    </Suspense>
  );
}
