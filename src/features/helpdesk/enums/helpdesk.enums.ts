/** Must match ticket_team in SQL. */
export enum TicketTeam {
  It = 'it',
  Hr = 'hr',
  Finance = 'finance',
  Facilities = 'facilities',
}

/** Must match ticket_status in SQL. */
export enum TicketStatus {
  Open = 'open',
  InProgress = 'in_progress',
  Waiting = 'waiting',
  Resolved = 'resolved',
  Closed = 'closed',
}

/** Must match ticket_priority in SQL. */
export enum TicketPriority {
  Low = 'low',
  Normal = 'normal',
  High = 'high',
  Urgent = 'urgent',
}

/** Must match ticket_message_kind in SQL. 'note' is internal to the team. */
export enum TicketMessageKind {
  Reply = 'reply',
  Note = 'note',
}

/** The queue's chips. */
export enum QueueView {
  Unassigned = 'unassigned',
  Mine = 'mine',
  Open = 'open',
  Waiting = 'waiting',
  Resolved = 'resolved',
}
