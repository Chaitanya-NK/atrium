'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button, EmptyState, Progress, Skeleton, toast } from '@kineticui/ui';
import { ChevronLeftIcon, PlusIcon, TrashIcon, UserPlusIcon } from '@kineticui/icons';
import { PersonAvatar } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { AddTaskDialog } from '../components/add-task-dialog';
import { BuddyDialog } from '../components/buddy-dialog';
import { JoinerSentCard } from '../components/joiner-sent-card';
import { PlanDialog } from '../components/plan-dialog';
import { PlanCard } from '../components/plan-card';
import { usePlan } from '../hooks/use-welcome';
import { TaskRow } from '../components/task-row';
import { OWNER_ORDER } from '../constants/onboarding.constants';
import { OnboardingOwner } from '../enums/onboarding.enums';
import { useDayLabels } from '../hooks/use-day-labels';
import { useChecklist, useRemoveTask, useSetTaskDone } from '../hooks/use-onboarding';
import type { Checklist, ChecklistTask, OnboardingPerson } from '../schemas/onboarding.schema';
import { groupByPhase, isLate, percentDone } from '../utils/onboarding.utils';

/** HR's page for one joiner: every task, grouped by when it's due, and their people. */
export function ChecklistScreen({ id, today }: { id: string; today: string }) {
  const t = useTranslations('onboarding.checklist');
  const checklist = useChecklist(id);

  const back = (
    <Link
      href={ROUTES.onboarding}
      className="text-muted hover:text-foreground flex w-fit items-center gap-1 text-sm"
    >
      <ChevronLeftIcon size={15} aria-hidden /> {t('back')}
    </Link>
  );

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      {back}
      {checklist.isPending ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : checklist.isError ? (
        <EmptyState icon={<UserPlusIcon />} title={t('errorTitle')} description={t('errorBody')} />
      ) : (
        <ChecklistBody data={checklist.data} today={today} />
      )}
    </div>
  );
}

function ChecklistBody({ data, today }: { data: Checklist; today: string }) {
  const t = useTranslations('onboarding.checklist');
  const tp = useTranslations('onboarding.phase');
  const days = useDayLabels(today);
  const setDone = useSetTaskDone();
  const remove = useRemoveTask();
  const [busy, setBusy] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [pickingBuddy, setPickingBuddy] = useState(false);
  const [planning, setPlanning] = useState(false);
  const plan = usePlan(data.id, true);

  const done = data.tasks.filter((x) => x.doneAt).length;
  const first = data.person.name.split(' ')[0] ?? data.person.name;
  const ownerName: Record<OnboardingOwner, string | null> = {
    [OnboardingOwner.Hr]: data.hr?.name ?? null,
    [OnboardingOwner.It]: t('itTeam'),
    [OnboardingOwner.Manager]: data.manager?.name ?? null,
    [OnboardingOwner.Joiner]: first,
    [OnboardingOwner.Buddy]: data.buddy?.name ?? t('noBuddy'),
  };

  async function toggle(task: ChecklistTask, next: boolean) {
    setBusy(task.id);
    const result = await setDone.mutateAsync({ taskId: task.id, done: next });
    setBusy(null);
    if (!result.ok) toast.error(t('toggleFailed'));
  }

  async function removeTask(task: ChecklistTask) {
    setBusy(task.id);
    const result = await remove.mutateAsync({ taskId: task.id });
    setBusy(null);
    if (result.ok) toast.success(t('removed', { title: task.title }));
    else toast.error(t('removeFailed'));
  }

  const note = (task: ChecklistTask) =>
    task.doneAt && task.doneBy
      ? t('doneBy', { name: task.doneBy })
      : task.oneOff && task.addedBy
        ? t('addedBy', { name: task.addedBy })
        : null;

  return (
    <>
      <header className="border-border bg-surface flex flex-wrap items-center gap-5 rounded-2xl border p-5">
        <PersonAvatar
          id={data.person.id}
          name={data.person.name}
          photoVersion={data.person.photoVersion}
          size="lg"
        />
        <div className="flex min-w-[260px] flex-1 flex-col">
          <h1 className="font-display text-2xl font-semibold tracking-tight">{data.person.name}</h1>
          <span className="text-muted text-sm">
            {[data.person.title, data.department, data.location].join(' · ')}
          </span>
          <span className="text-subtle text-xs">{data.email}</span>
        </div>
        <div className="flex flex-col items-end">
          <span className="font-display text-xl font-semibold">{days.date(data.startDate)}</span>
          <span className="text-subtle text-xs">{days.countdown(data.startDate)}</span>
        </div>
        <div className="flex w-52 flex-col gap-1.5">
          <span className="text-muted text-xs">
            {t('progress', { done, total: data.tasks.length })}
          </span>
          <Progress
            value={percentDone(done, data.tasks.length)}
            aria-label={t('progressLabel', { name: data.person.name })}
          />
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">{t('tasks')}</h2>
            <Button size="sm" onClick={() => setAdding(true)}>
              <PlusIcon size={15} aria-hidden /> {t('addTask')}
            </Button>
          </div>
          {groupByPhase(data.tasks).map((group) => (
            <div key={`phase-${group.phase}`} className="flex flex-col gap-2">
              <h3 className="text-subtle font-mono text-xs tracking-wider uppercase">
                {tp(group.phase)}
              </h3>
              <ul className="border-border bg-surface rounded-2xl border">
                {group.tasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    title={task.title}
                    hint={task.hint}
                    owner={task.owner}
                    ownerName={ownerName[task.owner]}
                    done={task.doneAt !== null}
                    due={days.date(task.dueDate)}
                    late={isLate(task, today)}
                    note={note(task)}
                    onToggle={(next) => toggle(task, next)}
                    pending={busy === task.id}
                    action={
                      task.oneOff ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={t('remove', { title: task.title })}
                          loading={busy === task.id}
                          onClick={() => removeTask(task)}
                        >
                          <TrashIcon size={15} aria-hidden />
                        </Button>
                      ) : null
                    }
                  />
                ))}
              </ul>
            </div>
          ))}
        </section>

        <aside className="flex flex-col gap-4">
          <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
            <h2 className="font-medium">{t('people')}</h2>
            <PersonLine label={t('manager')} person={data.manager} empty={t('noManager')} />
            <PersonLine label={t('buddy')} person={data.buddy} empty={t('noBuddy')} />
            <Button
              size="sm"
              variant="outline"
              className="w-fit"
              onClick={() => setPickingBuddy(true)}
            >
              {data.buddy ? t('changeBuddy') : t('pickBuddy')}
            </Button>
            <PersonLine label={t('hr')} person={data.hr} empty={t('noHr')} />
          </section>
          <PlanCard
            title={t('plan')}
            days={plan.data?.days ?? []}
            today={today}
            empty={t('noPlan')}
            action={
              <Button size="sm" variant="outline" onClick={() => setPlanning(true)}>
                {t('editPlan')}
              </Button>
            }
          />
          <JoinerSentCard onboardingId={data.id} name={data.person.name} />
          <section className="border-border bg-surface flex flex-col gap-2 rounded-2xl border p-5">
            <h2 className="font-medium">{t('byOwner')}</h2>
            {OWNER_ORDER.map((owner) => {
              const mine = data.tasks.filter((x) => x.owner === owner);
              if (mine.length === 0) return null;
              return (
                <div key={`by-${owner}`} className="flex items-center justify-between text-sm">
                  <span className="text-muted">{ownerName[owner] ?? '—'}</span>
                  <span className="font-mono text-xs">
                    {t('ownerCount', {
                      owner: t(`owners.${owner}`),
                      done: mine.filter((x) => x.doneAt).length,
                      total: mine.length,
                    })}
                  </span>
                </div>
              );
            })}
          </section>
        </aside>
      </div>

      <AddTaskDialog
        onboardingId={data.id}
        joinerName={data.person.name}
        startDate={data.startDate}
        owners={OWNER_ORDER}
        open={adding}
        onOpenChange={setAdding}
      />
      <PlanDialog
        onboardingId={data.id}
        joinerName={data.person.name}
        today={today}
        open={planning}
        onClose={() => setPlanning(false)}
      />
      {pickingBuddy ? (
        <BuddyDialog
          onboardingId={data.id}
          joiner={data.person}
          current={data.buddy?.id ?? null}
          open
          onOpenChange={(next) => (next ? null : setPickingBuddy(false))}
        />
      ) : null}
    </>
  );
}

function PersonLine({
  label,
  person,
  empty,
}: {
  label: string;
  person: OnboardingPerson | null;
  empty: string;
}) {
  return (
    <div className="flex items-center gap-3">
      {person ? (
        <PersonAvatar
          id={person.id}
          name={person.name}
          photoVersion={person.photoVersion}
          size="sm"
        />
      ) : null}
      <span className="flex min-w-0 flex-col">
        <span className={person ? 'text-sm font-medium' : 'text-warning text-sm'}>
          {person?.name ?? empty}
        </span>
        <span className="text-subtle text-xs">{person ? `${label} · ${person.title}` : label}</span>
      </span>
    </div>
  );
}
