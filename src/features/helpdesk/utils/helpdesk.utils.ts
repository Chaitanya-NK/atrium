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

export enum DueKind {
  /** Nobody from the team has replied yet. */
  Reply = 'reply',
  /** Replied; the fix is what's due. */
  Fix = 'fix',
  /** Waiting on the person: the clock is stopped. */
  Paused = 'paused',
  /** Resolved or closed. */
  Done = 'done',
}

export interface DueInfo {
  kind: DueKind;
  /** When it's due (null when paused or done). */
  at: string | null;
  late: boolean;
}

interface DueFields {
  status: TicketStatus;
  firstRepliedAt: string | null;
  replyDue: string;
  fixDue: string;
}

/** What's due next on a ticket, and whether it's late already. */
export function dueInfo(t: DueFields, now: Date): DueInfo {
  if (t.status === TicketStatus.Resolved || t.status === TicketStatus.Closed) {
    return { kind: DueKind.Done, at: null, late: false };
  }
  if (t.status === TicketStatus.Waiting) return { kind: DueKind.Paused, at: null, late: false };
  if (!t.firstRepliedAt) {
    return { kind: DueKind.Reply, at: t.replyDue, late: new Date(t.replyDue) < now };
  }
  return { kind: DueKind.Fix, at: t.fixDue, late: new Date(t.fixDue) < now };
}

/** A length of time the way the report shows it: 45m, 1h 25m, 2.1 days. */
export function durationLabel(minutes: number | null): string {
  if (minutes === null) return '—';
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 24 * 60) {
    const m = minutes % 60;
    return m === 0 ? `${Math.floor(minutes / 60)}h` : `${Math.floor(minutes / 60)}h ${m}m`;
  }
  return `${(minutes / (24 * 60)).toFixed(1)} days`;
}
