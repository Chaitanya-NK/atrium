import { RoleKey } from '@/shared/enums/role-key.enum';

export const CONCERN_KINDS = ['harassment', 'ethics', 'safety', 'unfair'] as const;
export type ConcernKind = (typeof CONCERN_KINDS)[number];
export const CONCERN_STATUSES = [
  'new',
  'acknowledged',
  'investigating',
  'waiting',
  'closed',
] as const;
export type ConcernStatus = (typeof CONCERN_STATUSES)[number];
export const CONCERN_OUTCOMES = ['upheld', 'informal', 'not_upheld', 'withdrawn'] as const;
export type ConcernOutcome = (typeof CONCERN_OUTCOMES)[number];

/** Who reads each kind; the reporter sees replies as coming from this group. */
export const KIND_GROUP = {
  harassment: 'committee',
  ethics: 'ethics',
  safety: 'hr',
  unfair: 'hr',
} as const satisfies Record<ConcernKind, string>;

export const BODY_MIN = 10;
export const BODY_MAX = 10000;
export const PLACE_MAX = 200;
export const PEOPLE_MAX = 500;
export const MESSAGE_MAX = 5000;

/** Evidence. Keep in step with rc_file_add (10 files a case, 20 MB each). */
export const FILE_MAX = 10;
export const FILE_MAX_MB = 20;
export const FILE_MAX_BYTES = FILE_MAX_MB * 1024 * 1024;
export const FILE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
  'text/plain',
  'audio/mpeg',
  'audio/mp4',
] as const;
export type ConcernFileType = (typeof FILE_TYPES)[number];
export const FILE_EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
} as const satisfies Record<ConcernFileType, string>;
export const CONCERN_STORAGE_PREFIX = 'concerns';

/**
 * A case code: RC- and three groups of four, from letters and digits that can't be mistaken for
 * each other (no 0, O, 1 or I). Keep in step with rc_code_hash.
 */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_PATTERN = /^(RC)?[A-HJ-NP-Z2-9]{12}$/;

export const REPORT_RULES = [
  'invalid_kind',
  'invalid_body',
  'invalid_date',
  'invalid_details',
  'invalid_code',
] as const;
export const CASE_RULES = [
  'too_many_tries',
  'closed',
  'invalid_body',
  'invalid_file',
  'too_many_files',
  'not_found',
] as const;

export const HANDLE_RULES = [
  'not_found',
  'closed',
  'invalid_body',
  'invalid_status',
  'invalid_handler',
  'invalid_outcome',
  'invalid_note',
] as const;

/** Who may open the handlers' pages. Friendly gates: the real checks are in SQL (rc_can_handle). */
export const CONCERN_HANDLER_ROLES: readonly RoleKey[] = [
  RoleKey.Hr,
  RoleKey.InternalCommittee,
  RoleKey.EthicsOfficer,
  RoleKey.Ceo,
];
export const CONCERN_REPORT_ROLES: readonly RoleKey[] = [RoleKey.Hr, RoleKey.Ceo];

export const INBOX_TABS = ['open', 'waiting', 'closed'] as const;
export type InboxTab = (typeof INBOX_TABS)[number];
/** Statuses a handler can set by hand; closing has its own form. */
export const HANDLER_STATUSES = ['acknowledged', 'investigating', 'waiting'] as const;
export const CLOSING_NOTE_MIN = 10;
export const CLOSING_NOTE_MAX = 4000;

export const CONCERN_ENDPOINTS = {
  mine: '/api/v1/concerns/mine',
  inbox: '/api/v1/concerns/manage',
  handlerCase: (id: string) => `/api/v1/concerns/manage/${id}`,
  stats: '/api/v1/concerns/stats',
} as const;

export const concernKeys = {
  all: ['concerns'] as const,
  mine: () => [...concernKeys.all, 'mine'] as const,
  inbox: (tab: string) => [...concernKeys.all, 'inbox', tab] as const,
  handlerCase: (id: string) => [...concernKeys.all, 'handler', id] as const,
  stats: (year: number) => [...concernKeys.all, 'stats', year] as const,
  /** A case by id, or by code: the code stays in memory only, never in a URL. */
  case: (ref: { id: string | null; code: string | null }) =>
    [...concernKeys.all, 'case', ref.id ?? 'code', ref.code ?? ''] as const,
};
