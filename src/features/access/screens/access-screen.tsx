'use client';

import { useTranslations } from 'next-intl';
import { EmptyState, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from '@kineticui/ui';
import { ShieldIcon } from '@kineticui/icons';
import { ActivityList } from '../components/activity-list';
import { PeopleTab } from '../components/people-tab';
import { PermissionMatrix } from '../components/permission-matrix';
import { ACCESS_TABS } from '../constants/access.constants';
import { AccessTab } from '../enums/access.enums';
import { useAccessOverview } from '../hooks/use-access';

export function AccessScreen({ now }: { now: string }) {
  const t = useTranslations('access');
  const overview = useAccessOverview();

  return (
    <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-6 px-7 py-6">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-muted mt-1">{t('subtitle')}</p>
      </header>

      {overview.isPending ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : overview.isError ? (
        <EmptyState
          icon={<ShieldIcon />}
          title={t('errorTitle')}
          description={t('errorDescription')}
        />
      ) : (
        <Tabs defaultValue={AccessTab.People} variant="pill">
          <TabsList className="self-start">
            {ACCESS_TABS.map((tab) => (
              <TabsTrigger key={tab} value={tab} className="whitespace-nowrap">
                {t(`tabs.${tab}`)}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value={AccessTab.People}>
            <PeopleTab overview={overview.data} />
          </TabsContent>
          <TabsContent value={AccessTab.Permissions}>
            <PermissionMatrix rows={overview.data.matrix} roles={overview.data.roles} />
          </TabsContent>
          <TabsContent value={AccessTab.Activity}>
            <ActivityList entries={overview.data.activity} now={new Date(now)} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
