import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { ProjectScreen } from '@/features/projects';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('projects');
  return { title: t('title') };
}

interface ProjectPageProps {
  params: Promise<{ id: string }>;
}

async function ProjectForId({ params }: ProjectPageProps) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  await connection();
  return <ProjectScreen projectId={id} today={todayIn(APP_TIME_ZONE)} />;
}

export default function ProjectPage(props: ProjectPageProps) {
  return (
    <Suspense fallback={null}>
      <ProjectForId {...props} />
    </Suspense>
  );
}
