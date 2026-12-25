'use client';

import Link from 'next/link';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Badge, Button, Select, toast } from '@kineticui/ui';
import { PersonAvatar } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { PRIORITY_ORDER, SETTABLE_STATUSES } from '../constants/helpdesk.constants';
import { TicketStatus, type TicketPriority } from '../enums/helpdesk.enums';
import { useUpdateTicket } from '../hooks/use-helpdesk';
import { DueKind, dueInfo, durationLabel } from '../utils/helpdesk.utils';
import { MoveDialog } from './move-dialog';
import type { TicketCategory, TicketDetail, UpdateTicketInput } from '../schemas/helpdesk.schema';

/** Nobody has it: the assignee select can't hold an empty value. */
const NOBODY = 'nobody';

interface TicketSidebarProps {
  ticket: TicketDetail;
  categories: readonly TicketCategory[];
}

/** For the team: status, priority, category, who has it, the person who asked, activity. */
export function TicketSidebar({ ticket, categories }: TicketSidebarProps) {
  const t = useTranslations('helpdesk.side');
  const ts = useTranslations('helpdesk.status');
  const tp = useTranslations('helpdesk.priority');
  const tc = useTranslations('helpdesk.category');
  const format = useFormatter();
  const update = useUpdateTicket();
  const [moving, setMoving] = useState(false);
  const now = useNow({ updateInterval: 60_000 });
  const due = dueInfo(ticket, now);
  const fixAt = new Date(ticket.fixDue);
  const closed = ticket.status === TicketStatus.Closed;
  const cat = (key: string) => tc(`${ticket.team}.${key}` as Parameters<typeof tc>[0]);
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });

  async function change(fields: Partial<Omit<UpdateTicketInput, 'ticketId'>>) {
    const result = await update.mutateAsync({
      ticketId: ticket.id,
      status: null,
      priority: null,
      categoryId: null,
      assigneeId: null,
      ...fields,
    });
    if (result.ok) toast.success(t('saved'));
    else toast.error(t(`errors.${result.code}`));
  }

  const eventLine = (kind: string, details: Record<string, unknown>) => {
    const to = String(details.to ?? '');
    switch (kind) {
      case 'status':
        return t('events.status', { to: ts(to as TicketStatus) });
      case 'priority':
        return t('events.priority', { to: tp(to as TicketPriority) });
      case 'category':
        return t('events.category', { to: cat(to) });
      case 'assigned':
        return t('events.assigned', { to });
      case 'picked_up':
        return t('events.picked_up');
      case 'moved':
        return t('events.moved', { from: String(details.from ?? '') });
      case 'reopened':
        return t('events.reopened');
      case 'rated':
        return t('events.rated', { stars: Number(details.rating ?? 0) });
      case 'closed':
        return t('events.closed');
      default:
        return t('events.created');
    }
  };

  return (
    <aside className="flex flex-col gap-4">
      <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t('status')}
          <Select
            aria-label={t('status')}
            value={ticket.status}
            disabled={closed}
            onValueChange={(v) => void change({ status: v as TicketStatus })}
            options={(closed ? [TicketStatus.Closed] : SETTABLE_STATUSES).map((s) => ({
              value: s,
              label: ts(s),
            }))}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t('priority')}
            <Select
              aria-label={t('priority')}
              value={ticket.priority}
              disabled={closed}
              onValueChange={(v) => void change({ priority: v as TicketPriority })}
              options={PRIORITY_ORDER.map((p) => ({ value: p, label: tp(p) }))}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t('category')}
            <Select
              aria-label={t('category')}
              value={ticket.categoryId}
              disabled={closed}
              onValueChange={(v) => void change({ categoryId: v })}
              options={categories
                .filter((c) => c.team === ticket.team)
                .map((c) => ({ value: c.id, label: cat(c.key) }))}
            />
          </label>
        </div>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t('with')}
          <Select
            aria-label={t('with')}
            value={ticket.assignee?.id ?? NOBODY}
            disabled={closed}
            onValueChange={(v) => (v === NOBODY ? null : void change({ assigneeId: v }))}
            options={[
              ...(ticket.assignee ? [] : [{ value: NOBODY, label: t('nobody') }]),
              ...ticket.teamPeople.map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
        </label>
        {!closed && ticket.status !== TicketStatus.Resolved && ticket.moveTeams.length > 0 ? (
          <Button variant="ghost" size="sm" className="self-start" onClick={() => setMoving(true)}>
            {t('move')}
          </Button>
        ) : null}
      </section>
      {moving ? (
        <MoveDialog ticket={ticket} categories={categories} open onOpenChange={setMoving} />
      ) : null}

      <section className="border-border bg-surface flex flex-col gap-2.5 rounded-2xl border p-4">
        <h2 className="text-sm font-semibold">{t('due')}</h2>
        <div className="flex justify-between gap-3 text-sm">
          <span className="text-muted">{t('firstReplyDue')}</span>
          {ticket.firstRepliedAt ? (
            <span
              className={
                new Date(ticket.firstRepliedAt) > new Date(ticket.replyDue)
                  ? 'text-warning'
                  : 'text-success'
              }
            >
              {t('repliedIn', {
                time: durationLabel(
                  Math.round(
                    (Date.parse(ticket.firstRepliedAt) - Date.parse(ticket.createdAt)) / 60_000,
                  ),
                ),
              })}
            </span>
          ) : (
            <span className={due.late ? 'text-danger font-medium' : ''}>
              {due.late
                ? t('lateBy', { when: format.relativeTime(new Date(ticket.replyDue), now) })
                : when(ticket.replyDue)}
            </span>
          )}
        </div>
        <div className="flex justify-between gap-3 text-sm">
          <span className="text-muted">{t('fixDue')}</span>
          <span className={due.kind === DueKind.Fix && due.late ? 'text-danger font-medium' : ''}>
            {due.kind === DueKind.Done
              ? ticket.fixedLate
                ? t('fixedLate')
                : t('fixedOnTime')
              : due.kind === DueKind.Paused
                ? t('paused')
                : `${when(ticket.fixDue)} · ${format.relativeTime(fixAt, now)}`}
          </span>
        </div>
        {due.kind === DueKind.Paused ? (
          <span className="text-subtle text-xs">{t('pausedHint')}</span>
        ) : null}
      </section>

      <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-4">
        <h2 className="text-sm font-semibold">{t('from')}</h2>
        <Link
          href={ROUTES.person(ticket.requester.id)}
          className="flex items-center gap-3 rounded-lg focus-visible:outline-2"
        >
          <PersonAvatar
            id={ticket.requester.id}
            name={ticket.requester.name}
            photoVersion={ticket.requester.photoVersion}
          />
          <span className="flex flex-col">
            <span className="font-semibold">{ticket.requester.name}</span>
            <span className="text-subtle text-xs">
              {[ticket.requester.title, ticket.requesterPlace].filter(Boolean).join(' · ')}
            </span>
          </span>
        </Link>
        {ticket.asset ? (
          <Link
            href={ROUTES.asset(ticket.asset.id)}
            className="border-border bg-background hover:border-border-strong flex items-center gap-2 rounded-xl border p-2.5 text-sm"
          >
            <span className="text-accent font-mono text-xs font-semibold">{ticket.asset.tag}</span>
            <span className="min-w-0 flex-1 truncate">{ticket.asset.name}</span>
          </Link>
        ) : null}
        <span className="text-subtle text-xs">{t('earlier', { count: ticket.earlier })}</span>
        {ticket.rating ? (
          <span className="text-sm">
            <span className="text-warning">{'★'.repeat(ticket.rating)}</span>
            {ticket.ratingComment ? (
              <span className="text-muted"> · “{ticket.ratingComment}”</span>
            ) : null}
          </span>
        ) : null}
      </section>

      <section className="border-border bg-surface flex flex-col gap-2 rounded-2xl border p-4">
        <h2 className="text-sm font-semibold">{t('activity')}</h2>
        <ul className="flex flex-col gap-1.5">
          {ticket.events.map((e, i) => (
            <li key={`${e.createdAt}-${i}`} className="flex justify-between gap-3 text-xs">
              <span className="text-muted">
                {e.actor ? `${e.actor}: ` : ''}
                {eventLine(e.kind, e.details)}
              </span>
              <span className="text-subtle whitespace-nowrap">{when(e.createdAt)}</span>
            </li>
          ))}
        </ul>
        {ticket.firstRepliedAt ? (
          <Badge variant="neutral" className="self-start">
            {t('firstReply', { when: when(ticket.firstRepliedAt) })}
          </Badge>
        ) : null}
      </section>
    </aside>
  );
}
