import { RoleKey } from '@/shared/enums/role-key.enum';
import { TicketPriority, TicketStatus, TicketTeam } from '../enums/helpdesk.enums';

/** The role whose people answer each team's tickets (permission helpdesk.<team> in SQL). */
export const TEAM_ROLE: Record<TicketTeam, RoleKey> = {
  [TicketTeam.It]: RoleKey.It,
  [TicketTeam.Hr]: RoleKey.Hr,
  [TicketTeam.Finance]: RoleKey.Finance,
  [TicketTeam.Facilities]: RoleKey.Facilities,
};

/** Who sees the Help queue page. The real gate is helpdesk.<team> in SQL. */
export const QUEUE_ROLES: readonly RoleKey[] = Object.values(TEAM_ROLE);

/** Who sees the Helpdesk report: every team for HR, the CEO and admins; their own for the rest. */
export const REPORT_ROLES: readonly RoleKey[] = [...QUEUE_ROLES, RoleKey.Ceo, RoleKey.Admin];

/** The report's periods, in days. */
export const REPORT_PERIODS = [7, 30, 90] as const;
/** A resolved ticket closes by itself this many days later. Keep in step with the daily job. */
export const AUTO_CLOSE_DAYS = 7;

export const TEAM_ORDER: readonly TicketTeam[] = Object.values(TicketTeam);
export const PRIORITY_ORDER: readonly TicketPriority[] = [
  TicketPriority.Low,
  TicketPriority.Normal,
  TicketPriority.High,
  TicketPriority.Urgent,
];
/** What the team can set from the ticket page. Closed comes by itself (44B). */
export const SETTABLE_STATUSES: readonly TicketStatus[] = [
  TicketStatus.Open,
  TicketStatus.InProgress,
  TicketStatus.Waiting,
  TicketStatus.Resolved,
];
export const OPEN_STATUSES: readonly TicketStatus[] = [
  TicketStatus.Open,
  TicketStatus.InProgress,
  TicketStatus.Waiting,
];

export const SUBJECT_MAX = 120;
export const BODY_MAX = 5000;

/** Files on a ticket or reply. Keep in step with helpdesk_attach (5 files). */
export const ATTACHMENT_MAX_FILES = 5;
export const ATTACHMENT_MAX_MB = 10;
export const ATTACHMENT_MAX_BYTES = ATTACHMENT_MAX_MB * 1024 * 1024;
export const ATTACHMENT_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'text/csv',
] as const;
export const ATTACHMENT_EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'text/csv': 'csv',
} as const satisfies Record<(typeof ATTACHMENT_TYPES)[number], string>;
export const HELPDESK_STORAGE_PREFIX = 'helpdesk';

export const HELPDESK_ENDPOINTS = {
  mine: '/api/v1/helpdesk/tickets',
  options: '/api/v1/helpdesk/options',
  queue: '/api/v1/helpdesk/queue',
  ticket: (id: string) => `/api/v1/helpdesk/tickets/${id}`,
  attachment: (id: string) => `/api/v1/helpdesk/attachments/${id}`,
  report: '/api/v1/helpdesk/report',
} as const;

export const helpdeskKeys = {
  all: ['helpdesk'] as const,
  mine: () => [...helpdeskKeys.all, 'mine'] as const,
  options: () => [...helpdeskKeys.all, 'options'] as const,
  queue: (team: string) => [...helpdeskKeys.all, 'queue', team] as const,
  ticket: (id: string) => [...helpdeskKeys.all, 'ticket', id] as const,
  report: (days: number) => [...helpdeskKeys.all, 'report', days] as const,
};

export const UPLOAD_RULES = ['too_many_pending'] as const;

/** Codes helpdesk_create can raise. */
export const CREATE_TICKET_RULES = [
  'team_required',
  'category_invalid',
  'subject_invalid',
  'body_invalid',
  'asset_not_yours',
  'too_many_files',
  'invalid_upload',
] as const;

/** Codes helpdesk_reply can raise. */
export const REPLY_RULES = [
  'not_found',
  'body_invalid',
  'ticket_closed',
  'status_invalid',
  'too_many_files',
  'invalid_upload',
] as const;

/** Codes helpdesk_update can raise. */
export const UPDATE_TICKET_RULES = [
  'not_found',
  'ticket_closed',
  'status_invalid',
  'category_invalid',
  'assignee_not_in_team',
] as const;

/** Codes helpdesk_reopen can raise. */
export const REOPEN_RULES = ['not_found', 'not_requester', 'not_resolved'] as const;

/** Codes helpdesk_rate can raise. */
export const RATE_RULES = [
  'not_found',
  'not_requester',
  'cannot_rate',
  'rating_invalid',
  'comment_too_long',
] as const;

/** Codes helpdesk_move can raise. */
export const MOVE_RULES = [
  'not_found',
  'ticket_closed',
  'same_team',
  'category_invalid',
  'body_invalid',
] as const;
