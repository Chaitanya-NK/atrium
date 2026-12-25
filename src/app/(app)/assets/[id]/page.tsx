import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { ASSET_ROLES, AssetScreen } from '@/features/assets';
import { getSession } from '@/server/auth/get-session';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('assets');
  return { title: t('list.title') };
}

interface AssetPageProps {
  params: Promise<{ id: string }>;
}

async function AssetForId({ params }: AssetPageProps) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  await connection();
  const session = await getSession();
  if (!session || !ASSET_ROLES.some((role) => session.roles.includes(role))) notFound();
  return <AssetScreen assetId={id} today={todayIn(APP_TIME_ZONE)} />;
}

export default function AssetPage(props: AssetPageProps) {
  return (
    <Suspense fallback={null}>
      <AssetForId {...props} />
    </Suspense>
  );
}
