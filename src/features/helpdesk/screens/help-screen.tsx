'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import {
  Button,
  EmptyState,
  Rating,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
  toast,
} from '@kineticui/ui';
import { ClockIcon, MessageSquareIcon, PlusIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { NewTicketDialog } from '../components/new-ticket-dialog';
import { TEAM_ICON, TicketRef, TicketStatusBadge } from '../components/ticket-badges';
import { TEAM_ORDER } from '../constants/helpdesk.constants';
import { TicketStatus, TicketTeam } from '../enums/helpdesk.enums';
import { useHelpdeskOptions, useMyTickets, useRate } from '../hooks/use-helpdesk';
import { isOpenForMe, isWaitingOnMe } from '../utils/helpdesk.utils';

enum MineTab {
  Open = 'open',
  Closed = 'closed',
}

/** Help: raise a ticket with a team, and follow your own. */
export function HelpScreen() {
  const t = useTranslations('helpdesk.mine');
  const tt = useTranslations('helpdesk.team');
  const tc = useTranslations('helpdesk.category');
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const mine = useMyTickets();
  const options = useHelpdeskOptions();
  const [tab, setTab] = useState(MineTab.Open);
  const [asking, setAsking] = useState<TicketTeam | null>(null);

  const tickets = mine.data?.tickets ?? [];
  const open = tickets.filter(isOpenForMe);
  const closed = tickets.filter((x) => !isOpenForMe(x));
  const waiting = tickets.filter(isWaitingOnMe);
  const shown = tab === MineTab.Open ? open : closed;
  const rate = useRate();
  const toRate = tickets.find(
    (x) => x.canRate && x.rating === null && x.status === TicketStatus.Resolved,
  );

  async function rateNow(id: string, stars: number) {
    const result = await rate.mutateAsync({ ticketId: id, rating: stars, comment: '' });
    if (result.ok) toast.success(t('rated'));
    else toast.error(t('rateFailed'));
  }

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        <Button onClick={() => setAsking(TicketTeam.It)} disabled={!options.data}>
          <PlusIcon size={16} aria-hidden /> {t('new')}
        </Button>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {TEAM_ORDER.map((tm) => {
          const Icon = TEAM_ICON[tm];
          return (
            <button
              key={tm}
              type="button"
              disabled={!options.data}
              onClick={() => setAsking(tm)}
              className="border-border bg-surface hover:border-border-strong flex flex-col gap-1.5 rounded-2xl border p-4 text-left focus-visible:outline-2"
            >
              <span className="flex items-center gap-2.5 font-semibold">
                <span className="bg-surface-raised flex size-8 items-center justify-center rounded-lg">
                  <Icon size={16} aria-hidden />
                </span>
                {tt(tm)}
              </span>
              <span className="text-subtle text-xs">{t(`teamHint.${tm}`)}</span>
            </button>
          );
        })}
      </div>

      {waiting.map((w) => (
        <section
          key={w.id}
          className="border-warning/40 bg-warning-soft flex flex-wrap items-center gap-4 rounded-2xl border p-4"
        >
          <ClockIcon size={18} className="text-warning" aria-hidden />
          <div className="flex min-w-[240px] flex-1 flex-col">
            <span className="font-semibold">{t('waitingTitle', { team: tt(w.team) })}</span>
            <span className="text-muted text-sm">
              {w.ref} · {w.lastBy ? t('waitingBody', { name: w.lastBy }) : w.subject}
            </span>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href={ROUTES.ticket(w.id)}>{t('reply')}</Link>
          </Button>
        </section>
      ))}

      <Tabs
        defaultValue={MineTab.Open}
        value={tab}
        onValueChange={(v) => setTab(v as MineTab)}
        variant="pill"
      >
        <TabsList aria-label={t('tabsLabel')}>
          <TabsTrigger value={MineTab.Open}>
            {t('tabs.open')} <span className="text-subtle ml-1.5">{open.length}</span>
          </TabsTrigger>
          <TabsTrigger value={MineTab.Closed}>
            {t('tabs.closed')} <span className="text-subtle ml-1.5">{closed.length}</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {mine.isPending ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : mine.isError ? (
        <EmptyState
          icon={<MessageSquareIcon />}
          title={t('errorTitle')}
          description={t('errorBody')}
        />
      ) : shown.length === 0 ? (
        <EmptyState
          icon={<MessageSquareIcon />}
          title={tab === MineTab.Open ? t('emptyTitle') : t('emptyClosedTitle')}
          description={tab === MineTab.Open ? t('emptyBody') : t('emptyClosedBody')}
        />
      ) : (
        <ul className="border-border bg-surface divide-border flex flex-col divide-y rounded-2xl border">
          {shown.map((x) => (
            <li key={x.id}>
              <Link
                href={ROUTES.ticket(x.id)}
                className="hover:bg-surface-raised flex flex-wrap items-center gap-4 px-5 py-3.5 focus-visible:outline-2"
              >
                <TicketRef value={x.ref} />
                <span className="flex min-w-[260px] flex-1 flex-col">
                  <span className="font-medium">{x.subject}</span>
                  <span className="text-subtle text-xs">
                    {[
                      tt(x.team),
                      tc(`${x.team}.${x.category}` as Parameters<typeof tc>[0]),
                      x.assetTag,
                      x.assignee,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                <span className="text-subtle w-44 text-xs">
                  {x.lastByTeam && x.lastBy
                    ? t('lastReply', {
                        name: x.lastBy,
                        when: format.relativeTime(new Date(x.updatedAt), now),
                      })
                    : t('updated', { when: format.relativeTime(new Date(x.updatedAt), now) })}
                </span>
                {x.rating ? (
                  <span
                    className="text-warning text-sm"
                    aria-label={t('ratedAria', { count: x.rating })}
                  >
                    {'★'.repeat(x.rating)}
                  </span>
                ) : null}
                <TicketStatusBadge status={x.status} waitingOnYou />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {toRate ? (
        <section className="border-border bg-surface flex flex-wrap items-center gap-4 rounded-2xl border p-4">
          <div className="flex min-w-[260px] flex-1 flex-col">
            <span className="font-semibold">
              {t('rateTitle', { team: tt(toRate.team), ref: toRate.ref })}
            </span>
            <span className="text-muted text-sm">{t('rateBody')}</span>
          </div>
          <Rating aria-label={t('rateStars')} onValueChange={(v) => void rateNow(toRate.id, v)} />
          <Button variant="ghost" size="sm" asChild>
            <Link href={ROUTES.ticket(toRate.id)}>{t('reopen')}</Link>
          </Button>
        </section>
      ) : null}

      <p className="text-subtle text-xs">{t('footer')}</p>

      {options.data && asking ? (
        <NewTicketDialog
          key={asking}
          open
          team={asking}
          categories={options.data.categories}
          onOpenChange={(o) => (o ? null : setAsking(null))}
        />
      ) : null}
    </div>
  );
}
