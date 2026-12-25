'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button, EmptyState, Skeleton, toast } from '@kineticui/ui';
import { ChevronLeftIcon, MessageSquareIcon } from '@kineticui/icons';
import { useMyProfile } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { ApiError } from '@/shared/lib/api-error';
import { firstName } from '@/shared/utils/string.utils';
import { Conversation } from '../components/conversation';
import { RatingCard } from '../components/rating-card';
import { ReplyBox } from '../components/reply-box';
import { TicketRef, TicketStatusBadge } from '../components/ticket-badges';
import { TicketSidebar } from '../components/ticket-sidebar';
import { AUTO_CLOSE_DAYS } from '../constants/helpdesk.constants';
import { TicketStatus } from '../enums/helpdesk.enums';
import { useHelpdeskOptions, useTicket, useUpdateTicket } from '../hooks/use-helpdesk';

/** One ticket. The person who raised it sees the conversation; the team also sees notes and the sidebar. */
export function TicketScreen({ ticketId }: { ticketId: string }) {
  const t = useTranslations('helpdesk.ticket');
  const tt = useTranslations('helpdesk.team');
  const ticket = useTicket(ticketId);
  const options = useHelpdeskOptions();
  const me = useMyProfile();
  const update = useUpdateTicket();

  const isAgentView = Boolean(ticket.data?.isAgent && !ticket.data.isRequester);
  const back = (
    <Link
      href={isAgentView ? ROUTES.helpQueue : ROUTES.help}
      className="text-muted hover:text-foreground flex w-fit items-center gap-1 text-sm"
    >
      <ChevronLeftIcon size={15} aria-hidden /> {isAgentView ? t('backQueue') : t('back')}
    </Link>
  );

  if (ticket.isPending) {
    return (
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
        <Skeleton className="h-16 w-96 rounded-xl" />
        <Skeleton className="h-[480px] rounded-2xl" />
      </div>
    );
  }
  if (ticket.isError) {
    const missing = ticket.error instanceof ApiError && ticket.error.code === 'not_found';
    return (
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
        <Link
          href={ROUTES.help}
          className="text-muted hover:text-foreground flex w-fit items-center gap-1 text-sm"
        >
          <ChevronLeftIcon size={15} aria-hidden /> {t('back')}
        </Link>
        <EmptyState
          icon={<MessageSquareIcon />}
          title={missing ? t('notFoundTitle') : t('errorTitle')}
          description={missing ? t('notFoundBody') : t('errorBody')}
        />
      </div>
    );
  }

  const data = ticket.data;
  const team = tt(data.team);
  const myId = me.data?.employeeId ?? null;

  async function setStatus(status: TicketStatus, assigneeId: string | null = null) {
    const result = await update.mutateAsync({
      ticketId: data.id,
      status,
      priority: null,
      categoryId: null,
      assigneeId,
    });
    if (result.ok) toast.success(t(`moved.${status}`));
    else toast.error(t('moveFailed'));
  }

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      {back}
      <header className="flex flex-wrap items-center gap-3">
        <TicketRef value={data.ref} />
        <h1 className="font-display min-w-[280px] flex-1 text-2xl font-semibold tracking-tight">
          {data.subject}
        </h1>
        <TicketStatusBadge status={data.status} waitingOnYou={data.isRequester} />
        {isAgentView && data.status !== TicketStatus.Closed ? (
          <>
            {!data.assignee && myId ? (
              <Button variant="outline" onClick={() => setStatus(TicketStatus.InProgress, myId)}>
                {t('pickUp')}
              </Button>
            ) : null}
            {data.status !== TicketStatus.Resolved ? (
              <Button onClick={() => setStatus(TicketStatus.Resolved)}>{t('resolve')}</Button>
            ) : null}
          </>
        ) : null}
      </header>

      {data.isRequester && data.status === TicketStatus.Resolved ? (
        <p className="border-success/40 bg-success-soft rounded-2xl border px-4 py-3 text-sm">
          {t('resolvedBanner', { team, days: AUTO_CLOSE_DAYS })}
        </p>
      ) : data.isRequester && data.status === TicketStatus.Waiting ? (
        <p className="border-warning/40 bg-warning-soft rounded-2xl border px-4 py-3 text-sm">
          {t('waitingBanner', { team })}
        </p>
      ) : null}

      <div
        className={
          isAgentView
            ? 'grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]'
            : 'flex flex-col gap-4'
        }
      >
        <div className="flex flex-col gap-4">
          <Conversation messages={data.messages} team={team} />
          {data.isRequester && data.canRate ? (
            <RatingCard key={`rate-${data.id}`} ticket={data} team={team} />
          ) : null}
          {data.status === TicketStatus.Closed ? (
            <p className="text-muted text-sm">{t('closed')}</p>
          ) : (
            <ReplyBox key={`reply-${data.id}`} ticket={data} />
          )}
        </div>
        {isAgentView ? (
          <TicketSidebar ticket={data} categories={options.data?.categories ?? []} />
        ) : null}
      </div>

      {!isAgentView ? (
        <p className="text-subtle text-xs">
          {data.assignee
            ? t('withPerson', { name: firstName(data.assignee.name), team })
            : t('withTeam', { team })}
        </p>
      ) : null}
    </div>
  );
}
