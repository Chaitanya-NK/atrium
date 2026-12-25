'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { helpdeskApi } from '../api/helpdesk.api';
import { helpdeskKeys } from '../constants/helpdesk.constants';
import type { TicketTeam } from '../enums/helpdesk.enums';
import type { NewTicketInput, ReplyInput, UpdateTicketInput } from '../schemas/helpdesk.schema';

export function useMyTickets() {
  return useQuery({ queryKey: helpdeskKeys.mine(), queryFn: helpdeskApi.mine });
}

export function useHelpdeskOptions() {
  return useQuery({ queryKey: helpdeskKeys.options(), queryFn: helpdeskApi.options });
}

export function useQueue(team: TicketTeam | null) {
  return useQuery({
    queryKey: helpdeskKeys.queue(team ?? 'none'),
    queryFn: () => helpdeskApi.queue(team as TicketTeam),
    enabled: team !== null,
  });
}

export function useTicket(id: string) {
  return useQuery({ queryKey: helpdeskKeys.ticket(id), queryFn: () => helpdeskApi.ticket(id) });
}

/** A change shows in the ticket, the queue and the person's own list. */
function useRefreshAfter() {
  const queryClient = useQueryClient();
  return (result: { ok: boolean }) => {
    if (result.ok) void queryClient.invalidateQueries({ queryKey: helpdeskKeys.all });
  };
}

export function useCreateTicket() {
  const onSuccess = useRefreshAfter();
  return useMutation({
    mutationFn: (input: NewTicketInput) => helpdeskApi.create(input),
    onSuccess,
  });
}

export function useReply() {
  const onSuccess = useRefreshAfter();
  return useMutation({ mutationFn: (input: ReplyInput) => helpdeskApi.reply(input), onSuccess });
}

export function useUpdateTicket() {
  const onSuccess = useRefreshAfter();
  return useMutation({
    mutationFn: (input: UpdateTicketInput) => helpdeskApi.update(input),
    onSuccess,
  });
}
