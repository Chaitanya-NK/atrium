'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button, Skeleton, Tabs, TabsList, TabsTrigger } from '@kineticui/ui';
import { ListChecksIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { BoardView } from '../components/board-view';
import { MyTasksView } from '../components/my-tasks-view';
import { useOnboardingViewer } from '../hooks/use-onboarding';

enum View {
  Everyone = 'everyone',
  Mine = 'mine',
}

/** HR: everyone joining. Everyone else: their own tasks for the people joining. */
export function OnboardingScreen({ today }: { today: string }) {
  const t = useTranslations('onboarding');
  const viewer = useOnboardingViewer();
  const [view, setView] = useState(View.Everyone);

  const canManage = viewer.data?.canManage ?? false;
  const isIt = viewer.data?.isIt ?? false;
  const hasOwn = (viewer.data?.openTasks ?? 0) > 0;
  const showing = canManage && !(hasOwn && view === View.Mine) ? View.Everyone : View.Mine;

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">
            {viewer.isPending
              ? ' '
              : canManage
                ? t('subtitle.hr')
                : isIt
                  ? t('subtitle.it')
                  : t('subtitle.mine')}
          </p>
        </div>
        {canManage && hasOwn ? (
          <Tabs
            defaultValue={View.Everyone}
            value={view}
            onValueChange={(v) => setView(v as View)}
            variant="pill"
          >
            <TabsList aria-label={t('viewLabel')}>
              <TabsTrigger value={View.Everyone}>{t('views.everyone')}</TabsTrigger>
              <TabsTrigger value={View.Mine}>
                {t('views.mine')} <span className="opacity-70">{viewer.data?.openTasks}</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        ) : null}
        {canManage ? (
          <Button asChild variant="outline">
            <Link href={ROUTES.onboardingTemplates}>
              <ListChecksIcon size={16} aria-hidden /> {t('templatesLink')}
            </Link>
          </Button>
        ) : null}
      </header>

      {viewer.isPending ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : showing === View.Everyone ? (
        <BoardView today={today} />
      ) : (
        <MyTasksView today={today} isIt={isIt} />
      )}
    </div>
  );
}
