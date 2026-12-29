import { RoleKey } from '@/shared/enums/role-key.enum';
import { OnboardingLink, OnboardingOwner } from '../enums/onboarding.enums';

/** Who sees HR's board, a person's checklist and the templates. The real gate is onboarding.manage. */
export const ONBOARDING_MANAGE_ROLES: readonly RoleKey[] = [RoleKey.Hr, RoleKey.Admin];

export const TASK_TITLE_MAX = 80;
export const TASK_HINT_MAX = 160;
/** Tasks are due at most this many days either side of the start date. */
export const DUE_DAYS_MAX = 60;
/** After the start date, a checklist counts as onboarding for this many days. */
export const FIRST_DAYS = 30;
/** The board's "starting soon" count looks this far ahead. */
export const SOON_DAYS = 30;

export const OWNER_ORDER: readonly OnboardingOwner[] = Object.values(OnboardingOwner);

/** Which links each owner's template tasks can carry. */
export const LINKS_FOR_OWNER: Record<OnboardingOwner, readonly OnboardingLink[]> = {
  [OnboardingOwner.Hr]: [],
  [OnboardingOwner.It]: [
    OnboardingLink.Laptop,
    OnboardingLink.Phone,
    OnboardingLink.Accessory,
    OnboardingLink.AccessCard,
  ],
  [OnboardingOwner.Manager]: [OnboardingLink.Buddy, OnboardingLink.Plan],
  [OnboardingOwner.Joiner]: [
    OnboardingLink.Personal,
    OnboardingLink.Bank,
    OnboardingLink.Documents,
    OnboardingLink.Kit,
    OnboardingLink.Policies,
  ],
  [OnboardingOwner.Buddy]: [],
};

/** Links that tick when IT hands over an asset of that kind. */
export const ASSET_LINKS: readonly OnboardingLink[] = [
  OnboardingLink.Laptop,
  OnboardingLink.Phone,
  OnboardingLink.Accessory,
  OnboardingLink.AccessCard,
];

/** The owners a manager may give a one-off task to (HR: anyone). */
export const MANAGER_TASK_OWNERS: readonly OnboardingOwner[] = [
  OnboardingOwner.Manager,
  OnboardingOwner.Buddy,
  OnboardingOwner.Joiner,
];

/** Codes onboarding_set_done can raise. */
export const SET_DONE_RULES = ['not_found'] as const;
/** Codes onboarding_add_task can raise. */
export const ADD_TASK_RULES = [
  'not_found',
  'title_invalid',
  'hint_too_long',
  'owner_not_allowed',
  'date_required',
  'due_out_of_range',
] as const;
/** Codes onboarding_remove_task can raise. */
export const REMOVE_TASK_RULES = ['not_found', 'not_one_off'] as const;
/** Codes onboarding_set_buddy can raise. */
export const SET_BUDDY_RULES = ['not_found', 'buddy_invalid'] as const;
/** Codes onboarding_template_save can raise. */
export const TEMPLATE_SAVE_RULES = [
  'not_found',
  'title_invalid',
  'hint_too_long',
  'owner_not_allowed',
  'due_out_of_range',
  'link_wrong_owner',
] as const;
/** Codes onboarding_template_remove can raise. */
export const TEMPLATE_REMOVE_RULES = ['not_found'] as const;

export const ONBOARDING_ENDPOINTS = {
  viewer: '/api/v1/onboarding/viewer',
  board: '/api/v1/onboarding/board',
  mine: '/api/v1/onboarding/mine',
  checklist: (id: string) => `/api/v1/onboarding/${id}`,
  templates: '/api/v1/onboarding/templates',
  welcome: '/api/v1/onboarding/welcome',
  joiner: (id: string) => `/api/v1/onboarding/${id}/joiner`,
  plan: (id: string) => `/api/v1/onboarding/${id}/plan`,
  /** Opens one of a joiner's documents: a short-lived link to the file. */
  document: (id: string) => `/api/v1/onboarding/documents/${id}`,
} as const;

export const onboardingKeys = {
  all: ['onboarding'] as const,
  viewer: () => [...onboardingKeys.all, 'viewer'] as const,
  board: () => [...onboardingKeys.all, 'board'] as const,
  mine: () => [...onboardingKeys.all, 'mine'] as const,
  checklist: (id: string) => [...onboardingKeys.all, 'checklist', id] as const,
  templates: () => [...onboardingKeys.all, 'templates'] as const,
  welcome: () => [...onboardingKeys.all, 'welcome'] as const,
  joiner: (id: string) => [...onboardingKeys.all, 'joiner', id] as const,
  plan: (id: string) => [...onboardingKeys.all, 'plan', id] as const,
};

/** Documents a joiner can send: PDFs and photos. */
export const DOCUMENT_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'] as const;
export const DOCUMENT_EXTENSIONS = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
} as const satisfies Record<(typeof DOCUMENT_TYPES)[number], string>;
export const DOCUMENT_MAX_MB = 10;
export const DOCUMENT_MAX_BYTES = DOCUMENT_MAX_MB * 1024 * 1024;
/** Files of each kind (ID proof, contract). Keep in step with onboarding_add_documents. */
export const DOCUMENT_MAX_FILES = 5;
export const ONBOARDING_STORAGE_PREFIX = 'onboarding';

export const ADDRESS_MAX = 300;
export const EMERGENCY_NAME_MAX = 80;
export const EMERGENCY_RELATION_MAX = 40;
export const HOLDER_MAX = 80;
export const BANK_NAME_MAX = 80;
export const KIT_NOTE_MAX = 200;
export const PHONE_PATTERN = /^\+?[0-9 ()-]{7,20}$/;
export const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;
/** Indian bank account numbers: 9 to 18 digits. */
export const ACCOUNT_PATTERN = /^[0-9]{9,18}$/;

export const TSHIRT_SIZES = ['xs', 's', 'm', 'l', 'xl', 'xxl'] as const;
export const KEYBOARDS = ['us', 'uk', 'in'] as const;
export const KIT_EXTRAS = ['monitor', 'headset', 'mouse'] as const;

/** Codes the welcome page's saves can raise. */
export const PERSONAL_RULES = [
  'not_found',
  'address_invalid',
  'birth_date_invalid',
  'phone_invalid',
  'emergency_name_invalid',
  'emergency_relation_invalid',
  'emergency_phone_invalid',
] as const;
export const BANK_RULES = [
  'not_found',
  'holder_invalid',
  'account_invalid',
  'ifsc_invalid',
  'bank_name_too_long',
  'bank_key_missing',
] as const;
export const UPLOAD_RULES = ['too_many_pending'] as const;
export const DOCUMENT_RULES = ['not_found', 'invalid_upload', 'too_many_files'] as const;
export const KIT_RULES = [
  'not_found',
  'kit_locked',
  'laptop_invalid',
  'tshirt_invalid',
  'keyboard_invalid',
  'extras_invalid',
  'note_too_long',
] as const;
export const REVEAL_RULES = ['not_found', 'cannot_decrypt'] as const;

export const PLAN_TITLE_MAX = 120;
export const PLAN_DETAILS_MAX = 600;
/** The first week: this many working days. Keep in step with onboarding_plan_dates. */
export const PLAN_DAYS = 5;
export const PLAN_RULES = ['not_found', 'plan_invalid'] as const;
