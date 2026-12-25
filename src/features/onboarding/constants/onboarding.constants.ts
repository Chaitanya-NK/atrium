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
  [OnboardingOwner.Manager]: [OnboardingLink.Buddy],
  [OnboardingOwner.Joiner]: [],
  [OnboardingOwner.Buddy]: [],
};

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
} as const;

export const onboardingKeys = {
  all: ['onboarding'] as const,
  viewer: () => [...onboardingKeys.all, 'viewer'] as const,
  board: () => [...onboardingKeys.all, 'board'] as const,
  mine: () => [...onboardingKeys.all, 'mine'] as const,
  checklist: (id: string) => [...onboardingKeys.all, 'checklist', id] as const,
  templates: () => [...onboardingKeys.all, 'templates'] as const,
};
