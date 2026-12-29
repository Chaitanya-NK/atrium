import { RoleKey } from '@/shared/enums/role-key.enum';
import { PolicyCategory } from '../enums/policies.enums';

/** Who sees "Manage policies". The real gate is policies.manage. */
export const POLICIES_MANAGE_ROLES: readonly RoleKey[] = [RoleKey.Hr, RoleKey.Admin];

export const POLICY_CATEGORIES: readonly PolicyCategory[] = Object.values(PolicyCategory);
export const POLICY_TITLE_MAX = 120;
export const CHANGES_MAX = 600;
export const PDF_MAX_MB = 20;
export const PDF_MAX_BYTES = PDF_MAX_MB * 1024 * 1024;
export const POLICIES_STORAGE_PREFIX = 'policies';

export const UPLOAD_RULES = ['too_many_pending'] as const;
export const ACK_RULES = ['not_found', 'nothing_to_confirm', 'version_changed'] as const;
export const CREATE_RULES = [
  'title_invalid',
  'title_taken',
  'category_required',
  'confirm_by_invalid',
  'invalid_upload',
] as const;
export const PUBLISH_RULES = [
  'not_found',
  'confirm_by_invalid',
  'changes_too_long',
  'invalid_upload',
] as const;
export const UPDATE_RULES = ['not_found', 'title_invalid', 'title_taken'] as const;
export const RETIRE_RULES = ['not_found'] as const;
export const REMIND_RULES = ['not_found', 'nothing_pending', 'already_reminded'] as const;

export const POLICIES_ENDPOINTS = {
  list: '/api/v1/policies',
  policy: (id: string) => `/api/v1/policies/${id}`,
  manage: '/api/v1/policies/manage',
  pending: (id: string) => `/api/v1/policies/${id}/pending`,
  /** A version's PDF: shown in the page, or downloaded with ?download=1. */
  file: (versionId: string) => `/api/v1/policies/files/${versionId}`,
} as const;

export const policiesKeys = {
  all: ['policies'] as const,
  list: () => [...policiesKeys.all, 'list'] as const,
  policy: (id: string) => [...policiesKeys.all, 'policy', id] as const,
  manage: () => [...policiesKeys.all, 'manage'] as const,
  pending: (id: string) => [...policiesKeys.all, 'pending', id] as const,
};
