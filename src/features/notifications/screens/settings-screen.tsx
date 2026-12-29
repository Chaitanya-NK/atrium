'use client';

import { useTranslations } from 'next-intl';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@kineticui/ui';
import { NotificationPrefs } from '../components/notification-prefs';

const NOTIFICATIONS = 'notifications';

/** My settings: how Atrium reaches you. Sign-in, look, and date and time come next. */
export function SettingsScreen() {
  const t = useTranslations('settings');
  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-5 px-7 py-6">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-muted mt-1">{t('subtitle')}</p>
      </header>
      <Tabs defaultValue={NOTIFICATIONS} variant="pill">
        <TabsList className="self-start">
          <TabsTrigger value={NOTIFICATIONS}>{t('tabs.notifications')}</TabsTrigger>
        </TabsList>
        <TabsContent value={NOTIFICATIONS} className="mt-4 flex flex-col gap-3">
          <p className="text-muted text-sm">{t('notificationsIntro')}</p>
          <NotificationPrefs />
        </TabsContent>
      </Tabs>
    </div>
  );
}
