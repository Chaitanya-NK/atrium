import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { HelpScreen } from '@/features/helpdesk';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('helpdesk.mine');
  return { title: t('title') };
}

async function Help() {
  await connection();
  return <HelpScreen />;
}

export default function HelpPage() {
  return (
    <Suspense fallback={null}>
      <Help />
    </Suspense>
  );
}
