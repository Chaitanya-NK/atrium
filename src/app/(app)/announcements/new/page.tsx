import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { ANNOUNCEMENT_MANAGE_ROLES, AnnouncementFormScreen } from '@/features/announcements';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('announcements.form');
  return { title: t('newTitle') };
}

async function ForManagers() {
  await connection();
  const session = await getSession();
  if (!session || !ANNOUNCEMENT_MANAGE_ROLES.some((role) => session.roles.includes(role)))
    notFound();
  return <AnnouncementFormScreen id={null} />;
}

export default function NewAnnouncementPage() {
  return (
    <Suspense fallback={null}>
      <ForManagers />
    </Suspense>
  );
}
