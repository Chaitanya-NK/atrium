import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { HANDOVER_ROLES, HandoverScreen } from '@/features/assets';
import { getSession } from '@/server/auth/get-session';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { ROUTES } from '@/shared/constants/routes';
import { todayIn } from '@/shared/utils/date.utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('assets.handover');
  return { title: t('title') };
}

interface HandoverPageProps {
  params: Promise<{ id: string }>;
}

async function HandoverForId({ params }: HandoverPageProps) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  await connection();
  const session = await getSession();
  if (!session) redirect(ROUTES.login);
  if (!HANDOVER_ROLES.some((role) => session.roles.includes(role))) notFound();
  return <HandoverScreen employeeId={id} today={todayIn(APP_TIME_ZONE)} />;
}

export default function HandoverPage(props: HandoverPageProps) {
  return (
    <Suspense fallback={null}>
      <HandoverForId {...props} />
    </Suspense>
  );
}
