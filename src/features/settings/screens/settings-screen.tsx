'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Skeleton, Tabs, TabsContent, TabsList, TabsTrigger, toast } from '@kineticui/ui';
import { NotificationPrefs } from '@/features/notifications';
import { GOOGLE_LINKED, GoogleLinkFailure } from '@/shared/enums/google-link-failure.enum';
import { DateTimeTab } from '../components/date-time-tab';
import { GoogleCard } from '../components/google-card';
import { LookTab } from '../components/look-tab';
import { PasswordCard } from '../components/password-card';
import { SessionsCard } from '../components/sessions-card';
import { SETTINGS_TABS, type SettingsTab } from '../constants/settings.constants';
import { useSignIn } from '../hooks/use-settings';

interface SettingsScreenProps {
  tab: SettingsTab;
  /** How linking Google went, when Google just sent the browser back here. */
  google: string | null;
}

function SignInTab() {
  const signIn = useSignIn();
  if (signIn.isPending) return <Skeleton className="h-[520px] rounded-2xl" />;
  if (!signIn.data) return null;
  const me = signIn.data;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <PasswordCard hasPassword={me.hasPassword} changedAt={me.passwordChangedAt} />
      <div className="flex flex-col gap-4">
        <GoogleCard linked={me.google} email={me.email} hasPassword={me.hasPassword} />
        <SessionsCard sessions={me.sessions} />
      </div>
    </div>
  );
}

/** My settings: how Atrium reaches you, how you sign in, how it looks, how it writes dates. */
export function SettingsScreen({ tab, google }: SettingsScreenProps) {
  const t = useTranslations('settings');
  const router = useRouter();
  const pathname = usePathname();

  // Say how linking Google went, once, then tidy the address.
  useEffect(() => {
    if (!google) return;
    if (google === GOOGLE_LINKED) toast.success(t('google.linkedToast'));
    else {
      const failure = Object.values(GoogleLinkFailure).find((f) => f === google);
      toast.error(failure ? t(`google.errors.${failure}`) : t('google.failed'));
    }
    router.replace(`${pathname}?tab=sign-in`);
  }, [google, pathname, router, t]);

  return (
    <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-5 px-7 py-6">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-muted mt-1">{t('subtitle')}</p>
      </header>
      <Tabs
        defaultValue={tab}
        variant="pill"
        onValueChange={(next) => router.replace(`${pathname}?tab=${next}`, { scroll: false })}
      >
        <TabsList className="self-start">
          {SETTINGS_TABS.map((key) => (
            <TabsTrigger key={key} value={key} className="whitespace-nowrap">
              {t(`tabs.${key}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="notifications" className="mt-4 flex flex-col gap-3">
          <p className="text-muted text-sm">{t('notificationsIntro')}</p>
          <NotificationPrefs />
        </TabsContent>
        <TabsContent value="sign-in" className="mt-4">
          <SignInTab />
        </TabsContent>
        <TabsContent value="look" className="mt-4">
          <LookTab />
        </TabsContent>
        <TabsContent value="date-time" className="mt-4">
          <DateTimeTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
