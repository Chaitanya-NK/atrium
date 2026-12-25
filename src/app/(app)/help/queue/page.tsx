import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { QUEUE_ROLES, QueueScreen } from '@/features/helpdesk';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('helpdesk.queue');
  return { title: t('title') };
}

async function ForRoles() {
  await connection();
  const session = await getSession();
  if (!session || !QUEUE_ROLES.some((role) => session.roles.includes(role))) notFound();
  return <QueueScreen />;
}

export default function HelpQueuePage() {
  return (
    <Suspense fallback={null}>
      <ForRoles />
    </Suspense>
  );
}
