import { RoleKey } from '@/shared/enums/role-key.enum';
import { AssetKind, AssetStatus, AssetStatusAction } from '../enums/assets.enums';

/** Who sees the Assets page. The real gate is asset.read in SQL (managers: their team). */
export const ASSET_ROLES: readonly RoleKey[] = [
  RoleKey.It,
  RoleKey.Hr,
  RoleKey.Ceo,
  RoleKey.Manager,
  RoleKey.Admin,
];

/** Who can open the handover form. The real gate is asset.read for everyone, in SQL. */
export const HANDOVER_ROLES: readonly RoleKey[] = [
  RoleKey.It,
  RoleKey.Hr,
  RoleKey.Ceo,
  RoleKey.Admin,
];

/** The sticker prefix of each kind. Keep in step with asset_tag_prefix in SQL. */
export const TAG_PREFIX: Record<AssetKind, string> = {
  [AssetKind.Laptop]: 'LT',
  [AssetKind.Phone]: 'PH',
  [AssetKind.Accessory]: 'AC',
  [AssetKind.AccessCard]: 'CD',
  [AssetKind.Key]: 'KY',
};
export const TAG_PATTERN = /^(LT|PH|AC|CD|KY)-\d{2,4}$/;

export const ASSET_NAME_MAX = 80;
export const ASSET_SERIAL_MAX = 60;
export const ASSET_SPECS_MAX = 120;
export const ASSET_NOTES_MAX = 1000;
export const HANDED_WITH_MAX = 120;
export const ASSET_NOTE_MAX = 300;
/** Below ten billion rupees: numeric(12, 2) in SQL. */
export const ASSET_COST_MAX = 9_999_999_999;

/** A warranty ending within this many days is flagged. */
export const WARRANTY_SOON_DAYS = 90;

/** The order kinds are listed in. */
export const KIND_ORDER: readonly AssetKind[] = Object.values(AssetKind);

/** Which moves each status offers on the asset page (besides assign and take back). */
export const STATUS_ACTIONS: Record<AssetStatus, readonly AssetStatusAction[]> = {
  [AssetStatus.InStock]: [AssetStatusAction.Repair, AssetStatusAction.Retire],
  [AssetStatus.InUse]: [AssetStatusAction.Repair],
  [AssetStatus.InRepair]: [AssetStatusAction.Repaired, AssetStatusAction.Retire],
  [AssetStatus.Retired]: [],
  [AssetStatus.Lost]: [AssetStatusAction.Found],
};

export const ASSETS_ENDPOINTS = {
  list: '/api/v1/assets',
  asset: (id: string) => `/api/v1/assets/${id}`,
  mine: '/api/v1/assets/mine',
  options: '/api/v1/assets/options',
  requests: '/api/v1/assets/requests',
  myRequests: '/api/v1/assets/requests/mine',
  leaving: '/api/v1/assets/leaving',
  person: (id: string) => `/api/v1/assets/person/${id}`,
  handover: (id: string) => `/api/v1/assets/handover/${id}`,
} as const;

export const assetKeys = {
  all: ['assets'] as const,
  list: () => [...assetKeys.all, 'list'] as const,
  asset: (id: string) => [...assetKeys.all, 'asset', id] as const,
  mine: () => [...assetKeys.all, 'mine'] as const,
  options: () => [...assetKeys.all, 'options'] as const,
  requests: () => [...assetKeys.all, 'requests'] as const,
  myRequests: () => [...assetKeys.all, 'my-requests'] as const,
  leaving: () => [...assetKeys.all, 'leaving'] as const,
  person: (id: string) => [...assetKeys.all, 'person', id] as const,
  handover: (id: string) => [...assetKeys.all, 'handover', id] as const,
};

export const REQUEST_DETAILS_MAX = 500;
export const REQUEST_REASON_MAX = 300;

/** Codes asset_request_create can raise. */
export const CREATE_REQUEST_RULES = [
  'details_invalid',
  'reason_too_long',
  'kind_required',
  'asset_not_yours',
  'already_reported',
] as const;

/** Codes asset_request_cancel can raise. */
export const CANCEL_REQUEST_RULES = ['not_waiting'] as const;

/** Codes asset_request_decide can raise (with asset_assign's and asset_change_status's). */
export const DECIDE_RULES = [
  'not_found',
  'not_waiting',
  'wrong_kind',
  'asset_not_with_them',
  'note_required',
  'decision_invalid',
  'not_in_stock',
  'employee_not_active',
  'status_not_allowed',
  'note_too_long',
  'date_in_future',
] as const;

/** Codes asset_save can raise. Keep in sync with the SQL. */
export const SAVE_ASSET_RULES = [
  'not_found',
  'tag_invalid',
  'tag_taken',
  'name_invalid',
  'serial_too_long',
  'serial_taken',
  'specs_too_long',
  'notes_too_long',
  'location_not_found',
  'cost_invalid',
  'purchased_in_future',
  'warranty_before_purchase',
  'employee_not_active',
  'date_required',
  'date_in_future',
  'handed_with_too_long',
] as const;

/** Codes asset_assign can raise. */
export const ASSIGN_RULES = [
  'not_found',
  'not_in_stock',
  'employee_not_active',
  'date_required',
  'date_in_future',
  'handed_with_too_long',
  'note_too_long',
] as const;

/** Codes asset_take_back can raise. */
export const TAKE_BACK_RULES = [
  'not_found',
  'not_assigned',
  'condition_required',
  'date_required',
  'date_in_future',
  'date_before_assigned',
  'note_too_long',
] as const;

/** Codes asset_change_status can raise. */
export const STATUS_RULES = [
  'not_found',
  'status_not_allowed',
  'still_assigned',
  'action_invalid',
  'date_required',
  'date_in_future',
  'date_before_assigned',
  'note_too_long',
] as const;
