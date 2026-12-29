'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Button,
  EmptyState,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@kineticui/ui';
import { BriefcaseIcon, ChevronLeftIcon, LogOutIcon, UserIcon } from '@kineticui/icons';
import { PersonAssetsCard } from '@/features/assets';
import { PersonDocuments, useMissingCount } from '@/features/documents';
import { PersonExit } from '@/features/exits';
import { PersonAvatar } from '@/features/people';
import { ApiError } from '@/shared/lib/api-error';
import { ROUTES } from '@/shared/constants/routes';
import { AccountCard } from '../components/account-card';
import { DirectReportsCard } from '../components/direct-reports-card';
import { EmployeeHistoryCard } from '../components/employee-history';
import { ExitBanner } from '../components/exit-banner';
import { JobDetailsCard } from '../components/job-details-card';
import { OffboardDialog } from '../components/offboard-dialog';
import { StageBadge } from '../components/stage-badge';
import { EmployeeStage } from '../enums/employees.enums';
import { useEmployee, useEmployeeFormOptions, useEmployeeHistory } from '../hooks/use-employees';

/** HR's page for one person: job details to read and change, their account, and their reports. */
export function EmployeeAdminScreen({ employeeId }: { employeeId: string }) {
  const t = useTranslations('employees');
  const person = useEmployee(employeeId);
  const options = useEmployeeFormOptions();
  const history = useEmployeeHistory(employeeId);
  const missingDocs = useMissingCount(employeeId);
  const [offboarding, setOffboarding] = useState(false);
  const now = new Date();

  const back = (
    <Link
      href={ROUTES.employees}
      className="text-muted hover:text-foreground flex w-fit items-center gap-1 text-sm"
    >
      <ChevronLeftIcon size={15} aria-hidden /> {t('admin.back')}
    </Link>
  );

  if (person.isPending || options.isPending) {
    return (
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
        {back}
        <Skeleton className="h-16 w-96 rounded-xl" />
        <Skeleton className="h-[420px] rounded-2xl" />
      </div>
    );
  }

  if (person.isError || options.isError) {
    const missing = person.error instanceof ApiError && person.error.code === 'not_found';
    return (
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
        {back}
        <EmptyState
          icon={<BriefcaseIcon />}
          title={missing ? t('admin.notFoundTitle') : t('errorTitle')}
          description={missing ? t('admin.notFoundBody') : t('errorDescription')}
        />
      </div>
    );
  }

  const p = person.data;
  const canOffboard = p.stage === EmployeeStage.Active || p.stage === EmployeeStage.Invited;
  const leaving = p.stage === EmployeeStage.Leaving || p.stage === EmployeeStage.Exited;
  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      {back}
      <header className="flex flex-wrap items-center gap-4">
        <PersonAvatar
          id={p.employeeId}
          name={p.name}
          size="lg"
          photoVersion={p.stage === EmployeeStage.Invited ? null : undefined}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl font-semibold tracking-tight">{p.name}</h1>
            <StageBadge stage={p.stage} />
          </div>
          <p className="text-muted mt-1 text-sm">
            {p.title} · {p.department} · {p.location} ·{' '}
            <span className="font-mono text-xs">{p.empCode}</span>
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href={ROUTES.person(p.employeeId)}>
              <UserIcon size={16} aria-hidden /> {t('admin.viewProfile')}
            </Link>
          </Button>
          {canOffboard ? (
            <Button
              variant="outline"
              className="border-danger/50 text-danger hover:bg-danger-soft"
              onClick={() => setOffboarding(true)}
            >
              <LogOutIcon size={16} aria-hidden /> {t('offboard.button')}
            </Button>
          ) : null}
        </div>
      </header>

      <ExitBanner person={p} onChange={() => setOffboarding(true)} />
      {/* Keyed by the scheduled day, so reopening after a change starts from the saved values. */}
      <OffboardDialog
        key={`${p.lastWorkingDay}-${p.exitReportsTo}`}
        person={p}
        managers={options.data.managers}
        open={offboarding}
        onOpenChange={setOffboarding}
      />

      <Tabs defaultValue="job" variant="pill" className="flex flex-col gap-5">
        <TabsList className="w-fit">
          <TabsTrigger value="job" className="whitespace-nowrap">
            {t('history.jobTab')}
          </TabsTrigger>
          {p.stage === EmployeeStage.Invited ? null : (
            <TabsTrigger value="documents" className="whitespace-nowrap">
              {t('history.documentsTab')}
              {missingDocs ? (
                <span className="bg-warning-soft text-warning ml-2 rounded-full px-1.5 text-[11px] tabular-nums">
                  {t('history.missingDocs', { count: missingDocs })}
                </span>
              ) : null}
            </TabsTrigger>
          )}
          {leaving ? (
            <TabsTrigger value="exit" className="whitespace-nowrap">
              {t('history.exitTab')}
            </TabsTrigger>
          ) : null}
          <TabsTrigger value="history" className="whitespace-nowrap">
            {t('history.historyTab')}
            <span className="bg-surface-raised text-subtle ml-2 rounded-full px-1.5 text-[11px] tabular-nums">
              {history.data?.total ?? '·'}
            </span>
          </TabsTrigger>
        </TabsList>
        <TabsContent value="job">
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <JobDetailsCard person={p} options={options.data} now={now} />
            <aside className="flex flex-col gap-5">
              <AccountCard person={p} now={now} />
              <DirectReportsCard person={p} />
              {p.stage === EmployeeStage.Invited ? null : (
                <PersonAssetsCard employeeId={p.employeeId} name={p.name} leaving={leaving} />
              )}
            </aside>
          </div>
        </TabsContent>
        <TabsContent value="documents">
          <PersonDocuments employeeId={p.employeeId} name={p.name} />
        </TabsContent>
        {leaving ? (
          <TabsContent value="exit">
            <PersonExit employeeId={p.employeeId} />
          </TabsContent>
        ) : null}
        <TabsContent value="history">
          <EmployeeHistoryCard name={p.name} history={history.data} pending={history.isPending} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
