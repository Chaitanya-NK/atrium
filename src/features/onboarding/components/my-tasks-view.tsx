'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Badge, Button, EmptyState, Skeleton, toast } from '@kineticui/ui';
import { CalendarDaysIcon, CheckCircleIcon, PlusIcon, TrashIcon } from '@kineticui/icons';
import { PersonAvatar } from '@/features/people';
import { ASSET_LINKS, KIT_EXTRAS, MANAGER_TASK_OWNERS } from '../constants/onboarding.constants';
import { OnboardingLink, OnboardingOwner } from '../enums/onboarding.enums';
import { useDayLabels } from '../hooks/use-day-labels';
import { useMyOnboardingTasks, useRemoveTask, useSetTaskDone } from '../hooks/use-onboarding';
import type { MyTask } from '../schemas/onboarding.schema';
import { groupByJoiner, isLate, type MyJoiner } from '../utils/onboarding.utils';
import { AddTaskDialog } from './add-task-dialog';
import { AssignAssetDialog, type AssetLink } from './assign-asset-dialog';
import { BuddyDialog } from './buddy-dialog';
import { PlanDialog } from './plan-dialog';
import { StatBox } from './stat-box';
import { TaskRow } from './task-row';

type AssignTarget = {
  kind: AssetLink;
  employeeId: string;
  name: string;
  location: string;
  prefer: string | null;
};

/** The viewer's own tasks for people joining: IT's, a manager's, a buddy's. */
export function MyTasksView({ today, isIt }: { today: string; isIt: boolean }) {
  const t = useTranslations('onboarding.mine');
  const tl = useTranslations('onboarding.link');
  const tk = useTranslations('onboarding.kit');
  const days = useDayLabels(today);
  const mine = useMyOnboardingTasks();
  const setDone = useSetTaskDone();
  const remove = useRemoveTask();
  const [busy, setBusy] = useState<string | null>(null);
  const [assigning, setAssigning] = useState<AssignTarget | null>(null);
  const [buddyFor, setBuddyFor] = useState<MyJoiner | null>(null);
  const [addingFor, setAddingFor] = useState<MyJoiner | null>(null);
  const [planFor, setPlanFor] = useState<MyJoiner | null>(null);

  if (mine.isPending) return <Skeleton className="h-96 rounded-2xl" />;
  if (mine.isError) {
    return (
      <EmptyState icon={<CheckCircleIcon />} title={t('errorTitle')} description={t('errorBody')} />
    );
  }

  const tasks = mine.data.tasks;
  // Joiners with something still to do first; each part soonest start first.
  const grouped = groupByJoiner(tasks);
  const joiners = [
    ...grouped.filter((j) => j.tasks.some((x) => !x.doneAt)),
    ...grouped.filter((j) => j.tasks.every((x) => x.doneAt)),
  ];
  const next = grouped.find((j) => j.startDate >= today) ?? null;
  if (joiners.length === 0) {
    return (
      <EmptyState icon={<CheckCircleIcon />} title={t('emptyTitle')} description={t('emptyBody')} />
    );
  }
  const open = tasks.filter((x) => !x.doneAt);
  const late = open.filter((x) => isLate(x, today));

  async function toggle(task: MyTask, done: boolean) {
    setBusy(task.id);
    const result = await setDone.mutateAsync({ taskId: task.id, done });
    setBusy(null);
    if (!result.ok) toast.error(t('toggleFailed'));
  }

  async function removeTask(task: MyTask) {
    setBusy(task.id);
    const result = await remove.mutateAsync({ taskId: task.id });
    setBusy(null);
    if (result.ok) toast.success(t('removed', { title: task.title }));
    else toast.error(t('removeFailed'));
  }

  function actionFor(task: MyTask, joiner: MyJoiner) {
    if (!task.doneAt && task.link === OnboardingLink.Buddy) {
      return (
        <Button size="sm" variant="outline" onClick={() => setBuddyFor(joiner)}>
          {t('pickBuddy')}
        </Button>
      );
    }
    if (!task.doneAt && task.link && ASSET_LINKS.includes(task.link) && isIt) {
      const kind = task.link as AssetLink;
      return (
        <Button
          size="sm"
          onClick={() =>
            setAssigning({
              kind,
              employeeId: joiner.person.id,
              name: joiner.person.name,
              location: joiner.location,
              // Their kit's laptop, or the desk extra this task is for, comes first in stock.
              prefer:
                kind === OnboardingLink.Laptop ? (task.kit?.match ?? null) : (task.kitItem ?? null),
            })
          }
        >
          {t('assign', {
            what: task.kitItem
              ? tk(`extraNames.${task.kitItem as (typeof KIT_EXTRAS)[number]}`).toLowerCase()
              : tl(task.link),
          })}
        </Button>
      );
    }
    if (!task.doneAt && task.link === OnboardingLink.Plan) {
      return (
        <Button size="sm" variant="outline" onClick={() => setPlanFor(joiner)}>
          {t('writePlan')}
        </Button>
      );
    }
    if (task.canRemove) {
      return (
        <Button
          size="sm"
          variant="ghost"
          aria-label={t('remove', { title: task.title })}
          loading={busy === task.id}
          onClick={() => removeTask(task)}
        >
          <TrashIcon size={15} aria-hidden />
        </Button>
      );
    }
    return null;
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatBox
          label={t('stats.open')}
          value={String(open.length)}
          hint={t('stats.openHint', { count: joiners.length })}
        />
        <StatBox
          label={t('stats.late')}
          value={String(late.length)}
          hint={
            late.length > 0
              ? [...new Set(late.map((x) => x.person.name.split(' ')[0]))].join(', ')
              : t('stats.lateNone')
          }
          tone={late.length > 0 ? 'text-danger' : undefined}
        />
        <StatBox
          label={t('stats.next')}
          value={next ? days.date(next.startDate) : '—'}
          hint={
            next
              ? t('stats.nextHint', {
                  name: next.person.name,
                  when: days.countdown(next.startDate),
                })
              : t('stats.nextNone')
          }
        />
      </div>

      {joiners.map((joiner) => {
        const first = joiner.person.name.split(' ')[0] ?? joiner.person.name;
        const isManager = joiner.tasks.some((x) => x.owner === OnboardingOwner.Manager);
        return (
          <article
            key={joiner.onboardingId}
            className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5"
          >
            <header className="flex flex-wrap items-center gap-4">
              <PersonAvatar
                id={joiner.person.id}
                name={joiner.person.name}
                photoVersion={joiner.person.photoVersion}
              />
              <div className="flex min-w-[240px] flex-1 flex-col">
                <span className="font-medium">{joiner.person.name}</span>
                <span className="text-muted text-sm">
                  {[joiner.person.title, joiner.department, joiner.location].join(' · ')}
                </span>
                {isIt && joiner.tasks[0]?.kit ? (
                  <span className="text-muted text-xs">
                    {t('kit', {
                      laptop: joiner.tasks[0].kit.laptop,
                      extras: joiner.tasks[0].kit.extras
                        .map((x) => tk(`extraNames.${x as (typeof KIT_EXTRAS)[number]}`))
                        .join(', '),
                      count: joiner.tasks[0].kit.extras.length,
                    })}
                  </span>
                ) : null}
                <span className="text-subtle text-xs">
                  {t('starts', {
                    date: days.date(joiner.startDate),
                    when: days.countdown(joiner.startDate),
                  })}
                </span>
              </div>
              {joiner.joinerTotal > 0 ? (
                <Badge
                  variant={joiner.joinerDone === joiner.joinerTotal ? 'success' : 'neutral'}
                  size="sm"
                >
                  {t('joinerProgress', {
                    name: first,
                    done: joiner.joinerDone,
                    total: joiner.joinerTotal,
                  })}
                </Badge>
              ) : null}
            </header>
            <ul className="border-border rounded-xl border">
              {joiner.tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  title={task.title}
                  hint={task.hint}
                  owner={task.owner}
                  done={task.doneAt !== null}
                  due={days.date(task.dueDate)}
                  late={isLate(task, today)}
                  note={task.doneBy && task.doneAt ? t('doneBy', { name: task.doneBy }) : null}
                  onToggle={(done) => toggle(task, done)}
                  pending={busy === task.id}
                  action={actionFor(task, joiner)}
                />
              ))}
            </ul>
            {isManager ? (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setPlanFor(joiner)}>
                  <CalendarDaysIcon size={15} aria-hidden /> {t('plan')}
                </Button>
                <Button variant="outline" size="sm" onClick={() => setAddingFor(joiner)}>
                  <PlusIcon size={15} aria-hidden /> {t('addTask', { name: first })}
                </Button>
              </div>
            ) : null}
          </article>
        );
      })}

      <AssignAssetDialog target={assigning} today={today} onClose={() => setAssigning(null)} />
      {buddyFor ? (
        <BuddyDialog
          key={buddyFor.onboardingId}
          onboardingId={buddyFor.onboardingId}
          joiner={buddyFor.person}
          current={null}
          open
          onOpenChange={(next) => (next ? null : setBuddyFor(null))}
        />
      ) : null}
      {planFor ? (
        <PlanDialog
          key={planFor.onboardingId}
          onboardingId={planFor.onboardingId}
          joinerName={planFor.person.name}
          today={today}
          open
          onClose={() => setPlanFor(null)}
        />
      ) : null}
      {addingFor ? (
        <AddTaskDialog
          key={addingFor.onboardingId}
          onboardingId={addingFor.onboardingId}
          joinerName={addingFor.person.name}
          startDate={addingFor.startDate}
          owners={MANAGER_TASK_OWNERS}
          open
          onOpenChange={(next) => (next ? null : setAddingFor(null))}
        />
      ) : null}
    </div>
  );
}
