import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { ANNOUNCEMENT_MANAGE_ROLES, AnnouncementFormScreen } from '@/features/announcements';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('announcements.form');
  return { title: t('editTitle') };
}

interface EditPageProps {
  params: Promise<{ id: string }>;
}

async function ForManagers({ params }: EditPageProps) {
  const { id } = await params;
  const session = await getSession();
  if (!z.uuid().safeParse(id).success) notFound();
  if (!session || !ANNOUNCEMENT_MANAGE_ROLES.some((role) => session.roles.includes(role)))
    notFound();
  return <AnnouncementFormScreen id={id} />;
}

export default function EditAnnouncementPage(props: EditPageProps) {
  return (
    <Suspense fallback={null}>
      <ForManagers {...props} />
    </Suspense>
  );
}
