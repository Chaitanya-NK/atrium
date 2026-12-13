import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { DirectoryScreen } from '@/features/people';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('people.directory');
  return { title: t('title') };
}

export default function PeoplePage() {
  return <DirectoryScreen />;
}
