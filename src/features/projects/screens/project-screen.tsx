'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Badge,
  Button,
  ConfirmDialog,
  DataList,
  EmptyState,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  toast,
} from '@kineticui/ui';
import {
  ChevronLeftIcon,
  KanbanIcon,
  PencilIcon,
  PlusIcon,
  SettingsIcon,
  TrashIcon,
  UserPlusIcon,
} from '@kineticui/icons';
import { PersonAvatar } from '@/features/people';
import { ProjectHoursPanel } from '@/features/timesheets';
import { ROUTES } from '@/shared/constants/routes';
import { ApiError } from '@/shared/lib/api-error';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { MemberDialog } from '../components/member-dialog';
import { MilestoneDialog } from '../components/milestone-dialog';
import { HealthBadge, ProjectCode, StatusBadge } from '../components/project-badges';
import { ProjectFormDialog } from '../components/project-form-dialog';
import { FULL_WEEK } from '../constants/projects.constants';
import { MilestoneStatus, ProjectStatus } from '../enums/projects.enums';
import { useProject, useRemoveMember } from '../hooks/use-projects';
import type { Milestone, ProjectDetail, ProjectMember } from '../schemas/projects.schema';
import { daysBetween, fullTimeEquivalent, nextMilestone } from '../utils/projects.utils';

/** The project page's two tabs; Hours is for the lead and HR. */
enum ProjectTab {
  Overview = 'overview',
  Hours = 'hours',
}

const MILESTONE_BADGE = {
  [MilestoneStatus.Done]: 'success',
  [MilestoneStatus.InProgress]: 'soft',
  [MilestoneStatus.Upcoming]: 'neutral',
} as const;

const MILESTONE_DOT = {
  [MilestoneStatus.Done]: 'bg-success',
  [MilestoneStatus.InProgress]: 'bg-accent',
  [MilestoneStatus.Upcoming]: 'bg-border-strong',
} as const;

export function ProjectScreen({ projectId, today }: { projectId: string; today: string }) {
  const t = useTranslations('projects.page');
  const tp = useTranslations('projects');
  const format = useFormatter();
  const project = useProject(projectId);
  const remove = useRemoveMember();
  const [editing, setEditing] = useState(false);
  const params = useSearchParams();
  const [tab, setTab] = useState(
    params.get('tab') === ProjectTab.Hours ? ProjectTab.Hours : ProjectTab.Overview,
  );
  const th = useTranslations('timesheets.projectHours');
  const chooseTab = (next: ProjectTab) => {
    setTab(next);
    window.history.replaceState(null, '', next === ProjectTab.Hours ? '?tab=hours' : '?');
  };
  /** undefined: closed; null: adding someone. */
  const [member, setMember] = useState<ProjectMember | null | undefined>(undefined);
  const [milestone, setMilestone] = useState<Milestone | null | undefined>(undefined);

  const day = (value: string, withYear = false) =>
    format.dateTime(parseDateOnly(value), {
      day: 'numeric',
      month: 'short',
      ...(withYear ? { year: 'numeric' } : {}),
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  const back = (
    <Link
      href={ROUTES.projects}
      className="text-muted hover:text-foreground flex w-fit items-center gap-1 text-sm"
    >
      <ChevronLeftIcon size={15} aria-hidden /> {t('back')}
    </Link>
  );

  if (project.isPending) {
    return (
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
        {back}
        <Skeleton className="h-16 w-96 rounded-xl" />
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-[420px] rounded-2xl" />
      </div>
    );
  }
  if (project.isError) {
    const missing = project.error instanceof ApiError && project.error.code === 'not_found';
    return (
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
        {back}
        <EmptyState
          icon={<KanbanIcon />}
          title={missing ? t('notFoundTitle') : t('errorTitle')}
          description={missing ? t('notFoundBody') : t('errorDescription')}
        />
      </div>
    );
  }

  const data = project.data;
  const lead = data.members.find((m) => m.isLead);
  const next = nextMilestone(data.milestones);
  const done = data.milestones.filter((m) => m.status === MilestoneStatus.Done).length;
  const canChangeTeam = data.canEdit && data.status !== ProjectStatus.Completed;

  async function handleRemove(m: ProjectMember) {
    const result = await remove.mutateAsync({ projectId: data.id, employeeId: m.id });
    if (!result.ok) {
      toast.error(result.code === 'lead_cannot_leave' ? t('removeLead') : t('removeFailed'));
      return;
    }
    toast.success(t('removed', { name: m.name, project: data.name }));
  }

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      {back}
      <header className="flex flex-wrap items-end gap-3">
        <div className="min-w-[280px] flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <ProjectCode code={data.code} />
            <h1 className="font-display text-3xl font-semibold tracking-tight">{data.name}</h1>
            <StatusBadge status={data.status} />
            <HealthBadge health={data.health} status={data.status} />
          </div>
          {data.description ? <p className="text-muted mt-2">{data.description}</p> : null}
        </div>
        {data.canEdit ? (
          <>
            <Button variant="outline" onClick={() => setEditing(true)}>
              <SettingsIcon size={16} aria-hidden /> {t('editProject')}
            </Button>
            {canChangeTeam ? (
              <Button onClick={() => setMember(null)}>
                <UserPlusIcon size={16} aria-hidden /> {t('addMember')}
              </Button>
            ) : null}
          </>
        ) : null}
      </header>

      {data.canEdit ? (
        <Tabs
          defaultValue={ProjectTab.Overview}
          value={tab}
          onValueChange={(v) => chooseTab(v as ProjectTab)}
          variant="pill"
        >
          <TabsList aria-label={th('tabsLabel')}>
            <TabsTrigger value={ProjectTab.Overview}>{th('tabs.overview')}</TabsTrigger>
            <TabsTrigger value={ProjectTab.Hours}>{th('tabs.hours')}</TabsTrigger>
          </TabsList>
        </Tabs>
      ) : null}

      {data.canEdit && tab === ProjectTab.Hours ? (
        <ProjectHoursPanel
          projectId={data.id}
          code={data.code}
          startDate={data.startDate}
          client={data.client}
          billable={data.billable}
          today={today}
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={t('dates')} hint={<DatesHint project={data} today={today} day={day} />}>
              {data.endDate ? `${day(data.startDate)} → ${day(data.endDate)}` : day(data.startDate)}
            </Stat>
            <Stat
              label={t('team')}
              hint={t('fullTime', { count: fullTimeEquivalent(data.members) })}
            >
              {data.members.length}
            </Stat>
            <Stat
              label={t('client')}
              hint={data.client ? (data.billable ? tp('billable') : tp('notBillable')) : null}
            >
              {data.client ?? tp('internal')}
            </Stat>
            <Stat
              label={t('milestones')}
              hint={
                data.milestones.length === 0
                  ? t('noMilestones')
                  : next
                    ? t('nextMilestone', { name: next.name, date: day(next.dueDate) })
                    : t('allDone')
              }
            >
              {done}{' '}
              <span className="text-subtle text-sm font-normal">
                {t('milestonesValue', { total: data.milestones.length })}
              </span>
            </Stat>
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            <section
              aria-labelledby="project-team"
              className="border-border bg-surface overflow-x-auto rounded-2xl border"
            >
              <div className="flex flex-wrap items-baseline gap-3 px-5 pt-4">
                <h2 id="project-team" className="flex-1 font-semibold">
                  {t('teamTitle')}
                </h2>
                <span className="text-subtle text-xs">{t('teamHint')}</span>
              </div>
              {data.members.length === 0 ? (
                <p className="text-muted px-5 py-10 text-center text-sm">{t('emptyTeam')}</p>
              ) : (
                <Table withBorder={false} className="mt-2 w-full min-w-[640px] text-sm">
                  <TableHead>
                    <TableRow className="text-subtle text-left text-xs">
                      <TableHeader className="px-5 py-2.5 font-medium">
                        {t('columns.person')}
                      </TableHeader>
                      <TableHeader className="px-3 py-2.5 font-medium">
                        {t('columns.role')}
                      </TableHeader>
                      <TableHeader className="px-3 py-2.5 text-right font-medium">
                        {t('columns.here')}
                      </TableHeader>
                      <TableHeader className="px-3 py-2.5 text-right font-medium">
                        {t('columns.all')}
                      </TableHeader>
                      <TableHeader className="px-3 py-2.5 font-medium">
                        {t('columns.since')}
                      </TableHeader>
                      {canChangeTeam ? (
                        <TableHeader className="px-5 py-2.5 text-right font-medium">
                          <span className="sr-only">{t('columns.actions')}</span>
                        </TableHeader>
                      ) : null}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.members.map((m) => {
                      const over = m.totalAllocation > FULL_WEEK;
                      return (
                        <TableRow key={m.id}>
                          <TableCell className="px-5 py-3">
                            <Link
                              href={ROUTES.person(m.id)}
                              className="flex items-center gap-3 rounded-lg focus-visible:outline-2"
                            >
                              <PersonAvatar
                                id={m.id}
                                name={m.name}
                                photoVersion={m.photoVersion}
                                size="sm"
                              />
                              <span className="min-w-0">
                                <span className="flex items-center gap-2 font-medium">
                                  <span className="truncate">{m.name}</span>
                                  {m.isLead ? (
                                    <Badge variant="success">{t('leadBadge')}</Badge>
                                  ) : null}
                                  {m.onNotice ? (
                                    <Badge variant="warning">{t('onNotice')}</Badge>
                                  ) : null}
                                </span>
                                <span className="text-subtle block truncate text-xs">
                                  {m.title}
                                </span>
                              </span>
                            </Link>
                          </TableCell>
                          <TableCell className="text-muted px-3 py-3">{m.role}</TableCell>
                          <TableCell className="px-3 py-3 text-right font-mono text-xs">
                            {m.allocation}%
                          </TableCell>
                          <TableCell
                            className={`px-3 py-3 text-right font-mono text-xs ${over ? 'text-warning font-semibold' : 'text-muted'}`}
                            title={over ? t('overWeek') : undefined}
                          >
                            {m.totalAllocation}%
                          </TableCell>
                          <TableCell className="text-muted px-3 py-3 whitespace-nowrap">
                            {day(m.joinedOn, true)}
                          </TableCell>
                          {canChangeTeam ? (
                            <TableCell className="px-5 py-3">
                              <span className="flex justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setMember(m)}
                                  aria-label={t('editMember', { name: m.name })}
                                >
                                  <PencilIcon size={15} aria-hidden />
                                </Button>
                                {m.isLead ? null : (
                                  <ConfirmDialog
                                    trigger={
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        aria-label={t('removeMember', { name: m.name })}
                                      >
                                        <TrashIcon size={15} aria-hidden />
                                      </Button>
                                    }
                                    title={t('removeTitle', { name: m.name, project: data.name })}
                                    description={t('removeBody')}
                                    confirmLabel={t('removeConfirm')}
                                    tone="destructive"
                                    onConfirm={() => handleRemove(m)}
                                  />
                                )}
                              </span>
                            </TableCell>
                          ) : null}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </section>

            <div className="flex flex-col gap-5">
              <section
                aria-labelledby="project-milestones"
                className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5"
              >
                <div className="flex items-center gap-3">
                  <h2 id="project-milestones" className="flex-1 font-semibold">
                    {t('milestonesTitle')}
                  </h2>
                  {data.canEdit ? (
                    <Button variant="outline" size="sm" onClick={() => setMilestone(null)}>
                      <PlusIcon size={15} aria-hidden /> {t('addMilestone')}
                    </Button>
                  ) : null}
                </div>
                {data.milestones.length === 0 ? (
                  <p className="text-muted text-sm">{t('emptyMilestones')}</p>
                ) : (
                  <ol className="flex flex-col gap-1">
                    {data.milestones.map((m) => {
                      const body = (
                        <>
                          <span
                            aria-hidden
                            className={`mt-1.5 size-2 shrink-0 rounded-full ${MILESTONE_DOT[m.status]}`}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm">{m.name}</span>
                            <span className="text-subtle block text-xs">
                              {m.doneOn
                                ? t('doneOn', { date: day(m.doneOn) })
                                : t('due', { date: day(m.dueDate) })}
                            </span>
                          </span>
                          <Badge variant={MILESTONE_BADGE[m.status]}>
                            {tp(`milestoneStatus.${m.status}`)}
                          </Badge>
                        </>
                      );
                      return (
                        <li key={m.id}>
                          {data.canEdit ? (
                            <button
                              type="button"
                              onClick={() => setMilestone(m)}
                              aria-label={t('editMilestone', { name: m.name })}
                              className="hover:bg-surface-raised -mx-2 flex w-[calc(100%+1rem)] items-start gap-3 rounded-lg px-2 py-1.5 text-left focus-visible:outline-2"
                            >
                              {body}
                            </button>
                          ) : (
                            <div className="flex items-start gap-3 py-1.5">{body}</div>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>

              <section
                aria-labelledby="project-details"
                className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5"
              >
                <h2 id="project-details" className="font-semibold">
                  {t('details')}
                </h2>
                <DataList
                  labelWidth={136}
                  items={[
                    { label: t('lead'), value: lead?.name ?? '—' },
                    {
                      label: t('billing'),
                      value: data.client
                        ? data.billable
                          ? t('billableYes', { client: data.client })
                          : t('billableNo')
                        : t('internalProject'),
                    },
                    {
                      label: t('created'),
                      value: data.createdBy
                        ? t('createdValue', {
                            name: data.createdBy,
                            date: day(data.createdOn, true),
                          })
                        : t('createdUnknown', { date: day(data.createdOn, true) }),
                    },
                    { label: t('whoEdits'), value: t('whoEditsValue') },
                  ]}
                />
              </section>
            </div>
          </div>
        </>
      )}

      {data.canEdit ? (
        <>
          <ProjectFormDialog
            key={editing ? 'project-open' : 'project-closed'}
            project={data}
            today={today}
            open={editing}
            onOpenChange={setEditing}
          />
          <MemberDialog
            key={`member-${member === undefined ? 'closed' : (member?.id ?? 'new')}`}
            project={data}
            member={member ?? null}
            today={today}
            open={member !== undefined}
            onOpenChange={(open) => {
              if (!open) setMember(undefined);
            }}
          />
          <MilestoneDialog
            key={`milestone-${milestone === undefined ? 'closed' : (milestone?.id ?? 'new')}`}
            projectId={data.id}
            milestone={milestone ?? null}
            defaultDue={data.endDate && data.endDate > today ? data.endDate : today}
            open={milestone !== undefined}
            onOpenChange={(open) => {
              if (!open) setMilestone(undefined);
            }}
          />
        </>
      ) : null}
    </div>
  );
}

function DatesHint({
  project,
  today,
  day,
}: {
  project: ProjectDetail;
  today: string;
  day: (value: string) => string;
}) {
  const t = useTranslations('projects.page');
  if (project.startDate > today) {
    return t('startsIn', { count: daysBetween(today, project.startDate) });
  }
  if (!project.endDate) return t('noEnd');
  if (project.status === ProjectStatus.Completed)
    return t('endedOn', { date: day(project.endDate) });
  const left = daysBetween(today, project.endDate);
  return left >= 0 ? t('daysLeft', { count: left }) : t('daysOver', { count: -left });
}

function Stat({ label, hint, children }: { label: string; hint: ReactNode; children: ReactNode }) {
  return (
    <div className="border-border bg-surface flex flex-col gap-1 rounded-2xl border p-4">
      <span className="text-subtle text-xs">{label}</span>
      <span className="text-lg font-semibold">{children}</span>
      {hint ? <span className="text-subtle text-xs">{hint}</span> : null}
    </div>
  );
}
