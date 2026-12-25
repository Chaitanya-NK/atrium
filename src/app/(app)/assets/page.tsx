import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { ASSET_ROLES, AssetsScreen } from '@/features/assets';
import { getSession } from '@/server/auth/get-session';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('assets');
  return { title: t('list.title') };
}

async function ForRoles() {
  await connection();
  const session = await getSession();
  if (!session || !ASSET_ROLES.some((role) => session.roles.includes(role))) notFound();
  return <AssetsScreen today={todayIn(APP_TIME_ZONE)} />;
}

export default function AssetsPage() {
  return (
    <Suspense fallback={null}>
      <ForRoles />
    </Suspense>
  );
}
