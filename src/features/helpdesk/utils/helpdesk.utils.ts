import { QueueView, TicketStatus } from '../enums/helpdesk.enums';
import type { MyTicket, QueueTicket } from '../schemas/helpdesk.schema';

/** Which tickets each queue chip shows. myId: the viewer's employee id. */
export function inQueueView(t: QueueTicket, view: QueueView, myId: string | null): boolean {
  switch (view) {
    case QueueView.Unassigned:
      return t.status === TicketStatus.Open && t.assignee === null;
    case QueueView.Mine:
      return t.assignee?.id === myId && t.status !== TicketStatus.Resolved;
    case QueueView.Open:
      return t.status !== TicketStatus.Resolved;
    case QueueView.Waiting:
      return t.status === TicketStatus.Waiting;
    case QueueView.Resolved:
      return t.status === TicketStatus.Resolved;
  }
}

/** Subject, reference, the person who raised it or category key, ignoring case. */
export function matchesTicket(t: QueueTicket, search: string): boolean {
  const needle = search.trim().toLowerCase();
  if (!needle) return true;
  return [t.ref, t.subject, t.requester.name, t.assignee?.name, t.assetTag]
    .filter((v): v is string => Boolean(v))
    .some((v) => v.toLowerCase().includes(needle));
}

/** On your own list: still going (open to resolved), or over. */
export const isOpenForMe = (t: MyTicket) => t.status !== TicketStatus.Closed;

/** The team asked you something and is waiting for your reply. */
export const isWaitingOnMe = (t: MyTicket) => t.status === TicketStatus.Waiting;
