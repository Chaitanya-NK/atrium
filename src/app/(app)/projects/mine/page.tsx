import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { MyProjectsScreen } from '@/features/projects';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('projects');
  return { title: t('mine.title') };
}

export default function MyProjectsPage() {
  return <MyProjectsScreen />;
}
