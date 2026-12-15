import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { LoginScreen } from '@/features/auth';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('login');
  return { title: t('submit') };
}

export default function LoginPage() {
  // The screen reads ?error= from the URL (Google sign-in), which needs a Suspense boundary.
  return (
    <Suspense fallback={null}>
      <LoginScreen />
    </Suspense>
  );
}
