'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { Badge, Button, EmptyState, Skeleton } from '@kineticui/ui';
import { ChevronLeftIcon, LayersIcon, SettingsIcon, UserPlusIcon } from '@kineticui/icons';
import { TodayBadge } from '@/features/org';
import { PersonAvatar } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { ApiError } from '@/shared/lib/api-error';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { firstName } from '@/shared/utils/string.utils';
import { AddPeopleDialog } from '../components/add-people-dialog';
import { MoveMemberDialog } from '../components/move-member-dialog';
import { TeamFormDialog } from '../components/team-form-dialog';
import { useTeam } from '../hooks/use-teams';
import { MemberToday, type TeamMember } from '../schemas/teams.schema';

export function TeamScreen({ teamId }: { teamId: string }) {
  const t = useTranslations('teams.page');
  const format = useFormatter();
  const team = useTeam(teamId);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [moving, setMoving] = useState<TeamMember | null>(null);

  const back = (
    <Link
      href={ROUTES.teams}
      className="text-muted hover:text-foreground flex w-fit items-center gap-1 text-sm"
    >
      <ChevronLeftIcon size={15} aria-hidden /> {t('back')}
    </Link>
  );

  if (team.isPending) {
    return (
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
        {back}
        <Skeleton className="h-16 w-96 rounded-xl" />
        <Skeleton className="h-[420px] rounded-2xl" />
      </div>
    );
  }
  if (team.isError) {
    const missing = team.error instanceof ApiError && team.error.code === 'not_found';
    return (
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
        {back}
        <EmptyState
          icon={<LayersIcon />}
          title={missing ? t('notFoundTitle') : t('errorTitle')}
          description={missing ? t('notFoundBody') : t('errorDescription')}
        />
      </div>
    );
  }

  const data = team.data;
  const lead = data.members.find((m) => m.isLead);
  const out = data.members.filter((m) => m.today.status === MemberToday.Leave).length;
  const next = data.members
    .filter((m) => m.nextLeave)
    .sort((a, b) => a.nextLeave!.start.localeCompare(b.nextLeave!.start))[0];
  const dates = (from: string, to: string) =>
    format.dateTimeRange(parseDateOnly(from), parseDateOnly(to), {
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      {back}
      <header className="flex flex-wrap items-end gap-3">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{data.name}</h1>
          <p className="text-muted mt-1">
            {data.description ? `${data.department} · ${data.description}` : data.department}
          </p>
        </div>
        {data.canManage ? (
          <>
            <Button variant="outline" onClick={() => setEditing(true)}>
              <SettingsIcon size={16} aria-hidden /> {t('editTeam')}
            </Button>
            <Button onClick={() => setAdding(true)}>
              <UserPlusIcon size={16} aria-hidden /> {t('addPeople')}
            </Button>
          </>
        ) : null}
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={t('lead')}>
          {lead ? (
            <span className="flex items-center gap-2.5">
              <PersonAvatar
                id={lead.id}
                name={lead.name}
                photoVersion={lead.photoVersion}
                size="sm"
              />
              {lead.name}
            </span>
          ) : (
            <span className="text-subtle">{t('noLead')}</span>
          )}
        </Stat>
        <Stat label={t('members')}>{data.members.length}</Stat>
        <Stat label={t('outToday')}>
          <span className={out ? 'text-warning' : undefined}>{out}</span>
        </Stat>
        <Stat label={t('nextLeave')}>
          {next?.nextLeave ? (
            t('nextLeaveValue', {
              name: firstName(next.name),
              dates: dates(next.nextLeave.start, next.nextLeave.end),
            })
          ) : (
            <span className="text-subtle">{t('none')}</span>
          )}
        </Stat>
      </div>

      {data.members.length === 0 ? (
        <p className="border-border text-muted rounded-2xl border border-dashed px-5 py-10 text-center text-sm">
          {t('emptyMembers')}
        </p>
      ) : (
        <div className="border-border bg-surface overflow-x-auto rounded-2xl border">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className="text-subtle text-left text-xs">
                <th className="px-5 py-3 font-medium">{t('columns.person')}</th>
                <th className="px-3 py-3 font-medium">{t('columns.manager')}</th>
                <th className="px-3 py-3 font-medium">{t('columns.office')}</th>
                <th className="px-3 py-3 font-medium">{t('columns.today')}</th>
                {data.canManage ? (
                  <th className="px-5 py-3 text-right font-medium">{t('columns.actions')}</th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {data.members.map((m) => (
                <tr key={m.id} className="border-border border-t">
                  <td className="px-5 py-3">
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
                          {m.isLead ? <Badge variant="success">{t('leadBadge')}</Badge> : null}
                          {m.onNotice ? <Badge variant="warning">{t('onNotice')}</Badge> : null}
                        </span>
                        <span className="text-subtle block truncate text-xs">{m.title}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="text-muted px-3 py-3">{m.managerName ?? '—'}</td>
                  <td className="text-muted px-3 py-3">{m.location}</td>
                  <td className="px-3 py-3">
                    <TodayBadge today={m.today} />
                  </td>
                  {data.canManage ? (
                    <td className="px-5 py-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setMoving(m)}
                        aria-label={t('moveLabel', { name: m.name })}
                      >
                        {t('move')}
                      </Button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-subtle text-xs">{t('footnote')}</p>

      {data.canManage ? (
        <>
          <TeamFormDialog
            team={data}
            departments={data.departments}
            open={editing}
            onOpenChange={setEditing}
          />
          <AddPeopleDialog team={data} open={adding} onOpenChange={setAdding} />
          <MoveMemberDialog team={data} member={moving} onClose={() => setMoving(null)} />
        </>
      ) : null}
    </div>
  );
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-border bg-surface flex flex-col gap-1 rounded-2xl border p-4">
      <span className="text-subtle text-xs">{label}</span>
      <span className="text-base font-semibold">{children}</span>
    </div>
  );
}
