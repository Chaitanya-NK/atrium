import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { KB_SPACES, SpaceScreen, type KbSpace } from '@/features/knowledge';

interface SpacePageProps {
  params: Promise<{ space: string }>;
}

const isSpace = (s: string): s is KbSpace => (KB_SPACES as readonly string[]).includes(s);

export async function generateMetadata({ params }: SpacePageProps): Promise<Metadata> {
  const [{ space }, t] = await Promise.all([params, getTranslations('knowledge')]);
  return { title: isSpace(space) ? t(`spaces.${space}.name`) : t('title') };
}

async function Space({ params }: SpacePageProps) {
  const { space } = await params;
  if (!isSpace(space)) notFound();
  return <SpaceScreen space={space} />;
}

export default function SpacePage(props: SpacePageProps) {
  return (
    <Suspense fallback={null}>
      <Space {...props} />
    </Suspense>
  );
}
