'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import {
  Button,
  Chip,
  ChipGroup,
  EmptyState,
  SearchInput,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@kineticui/ui';
import { InboxIcon } from '@kineticui/icons';
import { PersonAvatar, useMyProfile } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { DueLabel } from '../components/due-label';
import { PriorityLabel, TicketStatusBadge } from '../components/ticket-badges';
import { QueueView, TicketStatus, type TicketTeam } from '../enums/helpdesk.enums';
import { useHelpdeskOptions, useQueue, useUpdateTicket } from '../hooks/use-helpdesk';
import type { QueueTicket } from '../schemas/helpdesk.schema';
import { durationLabel, inQueueView, matchesTicket } from '../utils/helpdesk.utils';

/** A team's tickets: pick one up, open it, answer it. */
export function QueueScreen() {
  const t = useTranslations('helpdesk.queue');
  const tt = useTranslations('helpdesk.team');
  const tc = useTranslations('helpdesk.category');
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const options = useHelpdeskOptions();
  const me = useMyProfile();
  const teams = options.data?.agentTeams ?? [];
  const [picked, setPicked] = useState<TicketTeam | null>(null);
  const team = picked ?? teams[0] ?? null;
  const queue = useQueue(team);
  const update = useUpdateTicket();
  const [view, setView] = useState(QueueView.Open);
  const [search, setSearch] = useState('');
  const [picking, setPicking] = useState<string | null>(null);

  const myId = me.data?.employeeId ?? null;
  const tickets = useMemo(() => queue.data?.tickets ?? [], [queue.data]);
  const shown = tickets.filter((x) => inQueueView(x, view, myId) && matchesTicket(x, search));
  const ago = (iso: string) => format.relativeTime(new Date(iso), now);
  const dueLate = (x: QueueTicket) =>
    x.status !== TicketStatus.Waiting &&
    x.status !== TicketStatus.Resolved &&
    new Date(x.firstRepliedAt ? x.fixDue : x.replyDue) < now;

  async function pickUp(x: QueueTicket) {
    if (!myId) return;
    setPicking(x.id);
    const result = await update.mutateAsync({
      ticketId: x.id,
      status: null,
      priority: null,
      categoryId: null,
      assigneeId: myId,
    });
    setPicking(null);
    if (result.ok) toast.success(t('pickedUp', { ref: x.ref }));
    else toast.error(t('pickFailed'));
  }

  if (options.isSuccess && teams.length === 0) {
    return (
      <div className="mx-auto w-full max-w-[1200px] px-7 py-6">
        <EmptyState icon={<InboxIcon />} title={t('noTeamTitle')} description={t('noTeamBody')} />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{team ? t('subtitle', { team: tt(team) }) : ' '}</p>
        </div>
        {teams.length > 1 && team ? (
          <Select
            aria-label={t('teamLabel')}
            size="sm"
            className="w-44"
            value={team}
            onValueChange={(v) => setPicked(v as TicketTeam)}
            options={teams.map((x) => ({ value: x, label: tt(x) }))}
          />
        ) : null}
      </header>

      {queue.isPending || options.isPending ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : queue.isError ? (
        <EmptyState icon={<InboxIcon />} title={t('errorTitle')} description={t('errorBody')} />
      ) : (
        <>
          {queue.data ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat
                label={t('stats.open')}
                value={String(queue.data.stats.openNow)}
                hint={t('stats.openHint', { count: queue.data.stats.unassigned })}
              />
              <Stat
                label={t('stats.late')}
                value={String(queue.data.stats.late)}
                hint={
                  queue.data.stats.late > 0
                    ? queue.data.stats.lateRefs.join(', ')
                    : t('stats.lateNone')
                }
                tone={queue.data.stats.late > 0 ? 'text-danger' : undefined}
              />
              <Stat
                label={t('stats.reply')}
                value={durationLabel(queue.data.stats.replyMinutes)}
                hint={t('stats.replyHint')}
              />
              <Stat
                label={t('stats.rating')}
                value={
                  queue.data.stats.rating !== null ? `${queue.data.stats.rating.toFixed(1)} ★` : '—'
                }
                hint={t('stats.ratingHint', { count: queue.data.stats.ratings })}
                tone="text-warning"
              />
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <ChipGroup
              aria-label={t('viewLabel')}
              value={[view]}
              onValueChange={([next]) => next && setView(next as QueueView)}
              allowDeselect={false}
            >
              {Object.values(QueueView).map((v) => (
                <Chip key={v} value={v} size="sm">
                  {t(`views.${v}`)}
                  <span className="opacity-70">
                    {tickets.filter((x) => inQueueView(x, v, myId)).length}
                  </span>
                </Chip>
              ))}
            </ChipGroup>
            <span className="flex-1" />
            <SearchInput
              aria-label={t('search')}
              placeholder={t('search')}
              value={search}
              onValueChange={setSearch}
              className="w-72"
            />
          </div>

          {shown.length === 0 ? (
            <EmptyState
              icon={<InboxIcon />}
              title={t('emptyTitle')}
              description={t(`empty.${view}`)}
            />
          ) : (
            <div className="border-border bg-surface overflow-x-auto rounded-2xl border">
              <Table className="min-w-[960px]">
                <TableHead>
                  <TableRow className="text-subtle text-left text-xs">
                    <TableHeader className="px-5 py-3 font-medium">
                      {t('columns.ticket')}
                    </TableHeader>
                    <TableHeader className="px-3 py-3 font-medium">{t('columns.from')}</TableHeader>
                    <TableHeader className="px-3 py-3 font-medium">
                      {t('columns.priority')}
                    </TableHeader>
                    <TableHeader className="px-3 py-3 font-medium">
                      {t('columns.status')}
                    </TableHeader>
                    <TableHeader className="px-3 py-3 font-medium">{t('columns.with')}</TableHeader>
                    <TableHeader className="px-3 py-3 font-medium">{t('columns.due')}</TableHeader>
                    <TableHeader className="px-5 py-3">
                      <span className="sr-only">{t('columns.action')}</span>
                    </TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {shown.map((x) => (
                    <TableRow key={x.id} className={dueLate(x) ? 'bg-danger-soft/40' : undefined}>
                      <TableCell className="px-5 py-3">
                        <Link
                          href={ROUTES.ticket(x.id)}
                          className="flex flex-col rounded-lg hover:underline focus-visible:outline-2"
                        >
                          <span>
                            <span className="text-accent font-mono text-xs font-semibold">
                              {x.ref}
                            </span>{' '}
                            <span className="font-medium">{x.subject}</span>
                          </span>
                          <span className="text-subtle text-xs">
                            {[
                              tc(`${team}.${x.category}` as Parameters<typeof tc>[0]),
                              x.assetTag,
                              t('opened', { when: ago(x.createdAt) }),
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="px-3 py-3">
                        <span className="flex items-center gap-2.5">
                          <PersonAvatar
                            id={x.requester.id}
                            name={x.requester.name}
                            photoVersion={x.requester.photoVersion}
                            size="sm"
                          />
                          <span className="flex flex-col">
                            <span className="text-sm">{x.requester.name}</span>
                            <span className="text-subtle text-xs">{x.location ?? ''}</span>
                          </span>
                        </span>
                      </TableCell>
                      <TableCell className="px-3 py-3">
                        <PriorityLabel priority={x.priority} />
                      </TableCell>
                      <TableCell className="px-3 py-3">
                        <TicketStatusBadge status={x.status} />
                      </TableCell>
                      <TableCell className="text-muted px-3 py-3">
                        {x.assignee?.name ?? '—'}
                      </TableCell>
                      <TableCell className="px-3 py-3">
                        {x.status === TicketStatus.Resolved ? (
                          <span className="text-warning text-sm">
                            {x.rating ? (
                              '★'.repeat(x.rating)
                            ) : (
                              <span className="text-subtle">{t('notRated')}</span>
                            )}
                          </span>
                        ) : (
                          <DueLabel ticket={x} now={now} />
                        )}
                      </TableCell>
                      <TableCell className="px-5 py-3 text-right">
                        {x.status === TicketStatus.Open && !x.assignee ? (
                          <Button
                            size="sm"
                            loading={picking === x.id}
                            disabled={picking !== null || !myId}
                            onClick={() => pickUp(x)}
                          >
                            {t('pickUp')}
                          </Button>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  tone?: string;
}) {
  return (
    <div className="border-border bg-surface flex flex-col gap-1 rounded-2xl border p-4">
      <span className="text-subtle text-xs">{label}</span>
      <span className={`font-display text-2xl font-semibold ${tone ?? ''}`}>{value}</span>
      <span className="text-subtle truncate text-xs">{hint}</span>
    </div>
  );
}
