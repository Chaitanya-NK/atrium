import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getSession } from '@/server/auth/get-session';
import { ROUTES } from '@/shared/constants/routes';

async function Welcome() {
  const session = await getSession();
  if (!session) redirect(ROUTES.login);
  const t = await getTranslations('home');
  return <p className="text-lg">{t('welcome', { name: session.name })}</p>;
}

export default function DashboardPage() {
  return (
    <main className="p-8">
      <Suspense fallback={null}>
        <Welcome />
      </Suspense>
    </main>
  );
}
