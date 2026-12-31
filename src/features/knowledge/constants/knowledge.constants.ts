/** One space per helpdesk team. Keep in step with the ticket_team enum. */
export const KB_SPACES = ['it', 'hr', 'finance', 'facilities'] as const;
export type KbSpace = (typeof KB_SPACES)[number];
export const KB_KINDS = ['article', 'faq', 'file'] as const;
export type KbKind = (typeof KB_KINDS)[number];
export const KB_STATES = ['published', 'review', 'draft'] as const;
export type KbState = (typeof KB_STATES)[number];
export const REVIEW_MONTHS = [1, 3, 6, 12] as const;

export const TITLE_MAX = 160;
export const ANSWER_MAX = 2000;
export const NOTE_MAX = 200;
/** Words read per minute, for "4 min read". */
export const WORDS_PER_MINUTE = 200;
export const FILES_MAX = 10;
export const SEARCH_MAX = 100;
/** How much of a ticket's text is used to find articles. */
export const SUGGEST_TEXT_MAX = 500;
export const SEARCH_DEBOUNCE_MS = 250;
export const SUGGEST_DEBOUNCE_MS = 600;

export const FILE_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/csv',
  'image/png',
  'image/jpeg',
] as const;
export type KbFileType = (typeof FILE_TYPES)[number];
export const FILE_EXTENSIONS = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'text/csv': 'csv',
  'image/png': 'png',
  'image/jpeg': 'jpg',
} as const satisfies Record<KbFileType, string>;
export const FILE_MAX_MB = 20;
export const FILE_MAX_BYTES = FILE_MAX_MB * 1024 * 1024;

export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const;
export type KbImageType = (typeof IMAGE_TYPES)[number];
export const IMAGE_EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
} as const satisfies Record<KbImageType, string>;
export const IMAGE_MAX_MB = 5;
export const IMAGE_MAX_BYTES = IMAGE_MAX_MB * 1024 * 1024;
export const KB_STORAGE_PREFIX = 'knowledge';
/** Where an article picture is served from. The sanitiser only lets these through. */
export const KB_IMAGE_PATH = '/api/v1/knowledge/images/';

export const SAVE_RULES = [
  'not_found',
  'invalid_title',
  'invalid_answer',
  'body_too_long',
  'empty_body',
  'note_too_long',
  'invalid_review',
  'invalid_policy',
  'invalid_owner',
  'no_audience',
  'invalid_audience',
  'needs_file',
] as const;
export const ENTRY_RULES = ['not_found', 'no_version'] as const;
export const FILE_RULES = [
  'not_found',
  'too_many_files',
  'invalid_upload',
  'too_many_pending',
] as const;

export const KNOWLEDGE_ENDPOINTS = {
  spaces: '/api/v1/knowledge/spaces',
  entries: (space: KbSpace) => `/api/v1/knowledge/spaces/${space}/entries`,
  owners: (space: KbSpace) => `/api/v1/knowledge/spaces/${space}/owners`,
  feed: '/api/v1/knowledge/feed',
  entry: (id: string) => `/api/v1/knowledge/entries/${id}`,
  edit: (id: string) => `/api/v1/knowledge/entries/${id}/edit`,
  versions: (id: string) => `/api/v1/knowledge/entries/${id}/versions`,
  policies: '/api/v1/knowledge/policies',
  search: '/api/v1/knowledge/search',
  suggest: '/api/v1/knowledge/suggest',
  /** A download, not JSON. */
  file: (id: string) => `/api/v1/knowledge/files/${id}`,
} as const;

export const knowledgeKeys = {
  all: ['knowledge'] as const,
  spaces: () => [...knowledgeKeys.all, 'spaces'] as const,
  entries: (space: string) => [...knowledgeKeys.all, 'entries', space] as const,
  owners: (space: string) => [...knowledgeKeys.all, 'owners', space] as const,
  feed: (which: string) => [...knowledgeKeys.all, 'feed', which] as const,
  entry: (id: string) => [...knowledgeKeys.all, 'entry', id] as const,
  edit: (id: string) => [...knowledgeKeys.all, 'edit', id] as const,
  versions: (id: string) => [...knowledgeKeys.all, 'versions', id] as const,
  policies: () => [...knowledgeKeys.all, 'policies'] as const,
  search: (q: string) => [...knowledgeKeys.all, 'search', q] as const,
  suggest: (team: string, text: string) => [...knowledgeKeys.all, 'suggest', team, text] as const,
};
