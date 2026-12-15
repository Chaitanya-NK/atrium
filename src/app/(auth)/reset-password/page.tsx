import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ResetPasswordScreen } from '@/features/auth';
import { checkPasswordReset } from '@/server/auth/password-reset';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('resetPassword');
  // The token is in this page's URL: never send it to another site as a Referer.
  return { title: t('title'), referrer: 'no-referrer' };
}

interface ResetPasswordPageProps {
  searchParams: Promise<{ token?: string | string[] }>;
}

/** Checks the link on the server first, so a dead link says so before anyone types. */
async function ResetFromLink({ searchParams }: ResetPasswordPageProps) {
  const { token } = await searchParams;
  const value = typeof token === 'string' ? token : '';
  const valid = value ? await checkPasswordReset(value) : null;
  return <ResetPasswordScreen token={value} email={valid?.email ?? null} />;
}

export default function ResetPasswordPage(props: ResetPasswordPageProps) {
  return (
    <Suspense fallback={null}>
      <ResetFromLink {...props} />
    </Suspense>
  );
}
