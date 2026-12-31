import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { EVENT_MANAGE_ROLES, EventFormScreen } from '@/features/events';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('events.form');
  return { title: t('newTitle') };
}

async function ForManagers() {
  await connection();
  const session = await getSession();
  if (!session || !EVENT_MANAGE_ROLES.some((role) => session.roles.includes(role))) notFound();
  return <EventFormScreen id={null} />;
}

export default function NewEventPage() {
  return (
    <Suspense fallback={null}>
      <ForManagers />
    </Suspense>
  );
}
