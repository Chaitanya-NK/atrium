import { RoleKey } from '@/shared/enums/role-key.enum';
import { DocumentCategory } from '../enums/documents.enums';

/** Who sees the Documents tab on an employee's page. The real gate is documents.manage. */
export const DOCUMENTS_MANAGE_ROLES: readonly RoleKey[] = [RoleKey.Hr, RoleKey.Admin];

export const CATEGORIES: readonly DocumentCategory[] = Object.values(DocumentCategory);
/** What people pick when adding a file or a required type. Letters come from Atrium itself. */
export const ADD_CATEGORIES: readonly DocumentCategory[] = CATEGORIES.filter(
  (c) => c !== DocumentCategory.Letters,
);

export const FILE_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'] as const;
export const FILE_EXTENSIONS = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
} as const satisfies Record<(typeof FILE_TYPES)[number], string>;
export const FILE_MAX_MB = 10;
export const FILE_MAX_BYTES = FILE_MAX_MB * 1024 * 1024;
export const DOCUMENTS_STORAGE_PREFIX = 'documents';

export const TITLE_MAX = 120;
export const REQUIRED_TITLE_MAX = 80;

export const UPLOAD_RULES = ['too_many_pending'] as const;
export const ADD_RULES = ['not_found', 'title_invalid', 'type_invalid', 'invalid_upload'] as const;
export const UPDATE_RULES = ['not_found', 'title_invalid', 'type_invalid'] as const;
export const REMOVE_RULES = ['not_found', 'added_by_hr'] as const;
export const REQUIRED_SAVE_RULES = [
  'not_found',
  'title_invalid',
  'title_taken',
  'category_required',
] as const;
export const REQUIRED_REMOVE_RULES = ['not_found'] as const;
export const REMIND_RULES = ['nothing_missing', 'already_reminded'] as const;

export const DOCUMENTS_ENDPOINTS = {
  mine: '/api/v1/documents/mine',
  person: (employeeId: string) => `/api/v1/documents/people/${employeeId}`,
  types: '/api/v1/documents/required-types',
  /** Opens a document: a short-lived link to the file. */
  file: (id: string) => `/api/v1/documents/files/${id}`,
} as const;

export const documentsKeys = {
  all: ['documents'] as const,
  mine: () => [...documentsKeys.all, 'mine'] as const,
  person: (employeeId: string) => [...documentsKeys.all, 'person', employeeId] as const,
  types: () => [...documentsKeys.all, 'types'] as const,
};
