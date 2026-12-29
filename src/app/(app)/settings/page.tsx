import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SETTINGS_TABS, SettingsScreen, type SettingsTab } from '@/features/settings';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings');
  return { title: t('title') };
}

interface SettingsPageProps {
  searchParams: Promise<{ tab?: string; google?: string }>;
}

async function WithTab({ searchParams }: SettingsPageProps) {
  const { tab, google } = await searchParams;
  const picked = SETTINGS_TABS.find((t) => t === tab) ?? ('notifications' satisfies SettingsTab);
  return <SettingsScreen tab={picked} google={google?.slice(0, 40) ?? null} />;
}

export default function SettingsPage(props: SettingsPageProps) {
  return (
    <Suspense fallback={null}>
      <WithTab {...props} />
    </Suspense>
  );
}
