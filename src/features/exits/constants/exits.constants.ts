import { RoleKey } from '@/shared/enums/role-key.enum';
import { ExitAnswer, ExitMainReason, LetterKind, RatingArea } from '../enums/exits.enums';

/** Who sees the letters tab and templates. The real gate is exits.manage. */
export const EXITS_MANAGE_ROLES: readonly RoleKey[] = [RoleKey.Hr, RoleKey.Admin];

/** Who sees exit insights. The real gate is exits.insights; the CEO sees totals only. */
export const EXITS_INSIGHTS_ROLES: readonly RoleKey[] = [RoleKey.Hr, RoleKey.Admin, RoleKey.Ceo];

export const LETTER_KINDS: readonly LetterKind[] = Object.values(LetterKind);
export const EXIT_REASONS: readonly ExitMainReason[] = Object.values(ExitMainReason);
export const EXIT_ANSWERS: readonly ExitAnswer[] = Object.values(ExitAnswer);
/** The order the form asks them in. */
export const RATING_AREAS: readonly RatingArea[] = [
  RatingArea.Manager,
  RatingArea.Growth,
  RatingArea.Pay,
  RatingArea.Balance,
  RatingArea.Team,
];
export const INTERVIEW_TEXT_MAX = 1000;
export const NOTES_MAX = 2000;
/** Below this many leavers, the CEO's view folds a department into "Other". Same as SQL. */
export const MIN_GROUP = 3;

/** The {fields} a template may use. Keep in step with exit_letters_fields() in SQL. */
export const LETTER_FIELDS = [
  'name',
  'first_name',
  'employee_id',
  'title',
  'department',
  'join_date',
  'last_day',
  'exit_reason',
  'his_her',
  'him_her',
] as const;
export type LetterField = (typeof LETTER_FIELDS)[number];

export const HEADING_MAX = 80;
export const BODY_MAX = 4000;
export const COMPANY_MAX = 120;
export const ADDRESS_MAX = 200;
export const EMAIL_MAX = 254;

/** Where sent letters' PDFs live. */
export const LETTERS_STORAGE_PREFIX = 'letters';

/** Atrium's own wording, for "Reset". The same as migration 0043. */
export const DEFAULT_TEMPLATES: Record<LetterKind, { heading: string; body: string }> = {
  [LetterKind.Relieving]: {
    heading: 'Relieving letter',
    body:
      'This is to confirm that {name} (employee ID {employee_id}) worked with us as {title} in the {department} team from {join_date} to {last_day}.\n\n' +
      '{exit_reason} {first_name} has been relieved of {his_her} duties at the close of business on {last_day}, and has handed over {his_her} responsibilities and company property.\n\n' +
      'We wish {him_her} every success.',
  },
  [LetterKind.Experience]: {
    heading: 'Experience letter',
    body:
      "This is to certify that {name} worked with us from {join_date} to {last_day}. {first_name}'s last role was {title} in the {department} team.\n\n" +
      'During this time {first_name} was a valued member of the team. We thank {him_her} for {his_her} contributions and wish {him_her} well in {his_her} career.',
  },
};

export const LETTER_RULES = [
  'not_leaving',
  'already_sent',
  'heading_invalid',
  'body_invalid',
  'unknown_field',
  'signatory_invalid',
] as const;
export const APPROVE_RULES = ['not_leaving', 'already_sent', 'no_signatory'] as const;
export const CONTACT_RULES = ['not_leaving', 'email_invalid', 'email_is_work'] as const;
export const TEMPLATE_RULES = ['heading_invalid', 'body_invalid', 'unknown_field'] as const;
export const SETTINGS_RULES = ['company_invalid', 'address_invalid', 'signatory_invalid'] as const;
export const INTERVIEW_RULES = [
  'not_leaving',
  'answer_required',
  'rating_invalid',
  'text_too_long',
] as const;
export const NOTES_RULES = ['not_leaving', 'notes_too_long'] as const;

export const EXITS_ENDPOINTS = {
  person: (employeeId: string) => `/api/v1/exits/${employeeId}`,
  /** A letter as a PDF, as it would go out now. ?download=1 saves it. */
  letterPdf: (employeeId: string, kind: LetterKind) =>
    `/api/v1/exits/${employeeId}/letters/${kind}`,
  templates: '/api/v1/exits/templates',
  mine: '/api/v1/exits/mine',
  interviewMine: '/api/v1/exits/interview',
  interviewFor: (employeeId: string) => `/api/v1/exits/${employeeId}/interview`,
  insights: '/api/v1/exits/insights',
} as const;

export const exitsKeys = {
  all: ['exits'] as const,
  person: (employeeId: string) => [...exitsKeys.all, 'person', employeeId] as const,
  templates: () => [...exitsKeys.all, 'templates'] as const,
  mine: () => [...exitsKeys.all, 'mine'] as const,
  interviewMine: () => [...exitsKeys.all, 'interview', 'mine'] as const,
  interviewFor: (employeeId: string) => [...exitsKeys.all, 'interview', employeeId] as const,
  insights: (asCeo: boolean) => [...exitsKeys.all, 'insights', asCeo] as const,
};
