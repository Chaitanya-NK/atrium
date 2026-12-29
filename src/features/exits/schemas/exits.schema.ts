import { z } from 'zod';
import {
  ADDRESS_MAX,
  BODY_MAX,
  COMPANY_MAX,
  EMAIL_MAX,
  HEADING_MAX,
} from '../constants/exits.constants';
import { ExitReason, LetterKind } from '../enums/exits.enums';

const Time = z.union([
  z.date().transform((d) => d.toISOString()),
  z.iso.datetime({ offset: true }),
]);
const Day = z.union([z.iso.date(), z.date().transform((d) => d.toISOString().slice(0, 10))]);

export const SignatorySchema = z.object({ id: z.uuid(), name: z.string(), title: z.string() });
export type Signatory = z.infer<typeof SignatorySchema>;

export const LetterheadSchema = z.object({ companyName: z.string(), address: z.string() });
export type Letterhead = z.infer<typeof LetterheadSchema>;

export const ExitPersonSchema = z.object({
  employeeId: z.uuid(),
  name: z.string(),
  empCode: z.string(),
  title: z.string(),
  department: z.string(),
  joinDate: z.iso.date(),
  lastDay: z.iso.date(),
  exitReason: z.enum(ExitReason).nullable(),
  pronouns: z.string().nullable(),
  status: z.string(),
  workEmail: z.string(),
  personalEmail: z.string().nullable(),
});
export type ExitPerson = z.infer<typeof ExitPersonSchema>;

export const LetterSchema = z.object({
  kind: z.enum(LetterKind),
  heading: z.string(),
  body: z.string(),
  /** HR changed the wording for this person. */
  custom: z.boolean(),
  signatory: SignatorySchema.nullable(),
  approvedAt: z.iso.datetime({ offset: true }).nullable(),
  approvedBy: z.string().nullable(),
  sentAt: z.iso.datetime({ offset: true }).nullable(),
  documentId: z.uuid().nullable(),
});
export type Letter = z.infer<typeof LetterSchema>;

export const PersonExitSchema = z.object({
  person: ExitPersonSchema,
  letters: z.array(LetterSchema),
  signatories: z.array(SignatorySchema),
  letterhead: LetterheadSchema,
});
export type PersonExit = z.infer<typeof PersonExitSchema>;

export const TemplateSchema = z.object({
  kind: z.enum(LetterKind),
  heading: z.string(),
  body: z.string(),
});
export type Template = z.infer<typeof TemplateSchema>;

export const TemplatesPageSchema = z.object({
  templates: z.array(TemplateSchema),
  letterhead: LetterheadSchema,
  signatoryId: z.uuid().nullable(),
  signatories: z.array(SignatorySchema),
});
export type TemplatesPage = z.infer<typeof TemplatesPageSchema>;

export const MyExitSchema = z.object({
  employeeId: z.uuid(),
  lastDay: z.iso.date(),
  personalEmail: z.string().nullable(),
  relieving: z.object({ approved: z.boolean(), sent: z.boolean() }),
  experience: z.object({ approved: z.boolean(), sent: z.boolean() }),
});
export type MyExit = z.infer<typeof MyExitSchema>;
export const MineSchema = z.object({ exit: MyExitSchema.nullable() });

// ---- What the browser sends ----

export const PersonParamsSchema = z.object({ employeeId: z.uuid() });
export const LetterParamsSchema = z.object({ employeeId: z.uuid(), kind: z.enum(LetterKind) });

interface LetterMessages {
  headingInvalid: string;
  bodyInvalid: string;
}

/** The wording HR types, for a template or one person's letter. */
export function wordingSchema(m: LetterMessages) {
  return z.object({
    heading: z.string().trim().min(1, m.headingInvalid).max(HEADING_MAX, m.headingInvalid),
    body: z.string().trim().min(1, m.bodyInvalid).max(BODY_MAX, m.bodyInvalid),
  });
}
export type WordingInput = z.input<ReturnType<typeof wordingSchema>>;

export const SaveLetterSchema = z.object({
  employeeId: z.uuid(),
  kind: z.enum(LetterKind),
  /** null with body null: back to the template. */
  heading: z.string().trim().max(HEADING_MAX).nullable(),
  body: z.string().trim().max(BODY_MAX).nullable(),
  /** null: whoever usually signs. */
  signatoryId: z.uuid().nullable(),
});
export type SaveLetterInput = z.infer<typeof SaveLetterSchema>;

export const ApproveLetterSchema = z.object({
  employeeId: z.uuid(),
  kind: z.enum(LetterKind),
  approve: z.boolean(),
});
export type ApproveLetterInput = z.infer<typeof ApproveLetterSchema>;

export const ContactSchema = z.object({
  employeeId: z.uuid(),
  /** '' removes it. */
  email: z.union([z.literal(''), z.string().trim().max(EMAIL_MAX).pipe(z.email())]),
});
export type ContactInput = z.input<typeof ContactSchema>;

export const SaveTemplateSchema = z.object({
  kind: z.enum(LetterKind),
  heading: z.string().trim().min(1).max(HEADING_MAX),
  body: z.string().trim().min(1).max(BODY_MAX),
});
export type SaveTemplateInput = z.infer<typeof SaveTemplateSchema>;

export function settingsSchema(m: { companyInvalid: string; addressInvalid: string }) {
  return z.object({
    companyName: z.string().trim().min(1, m.companyInvalid).max(COMPANY_MAX, m.companyInvalid),
    address: z.string().trim().min(1, m.addressInvalid).max(ADDRESS_MAX, m.addressInvalid),
    /** '' : nobody by default. */
    signatoryId: z.uuid().or(z.literal('')),
  });
}
export type SettingsInput = z.input<ReturnType<typeof settingsSchema>>;
export const SaveSettingsSchema = settingsSchema({ companyInvalid: '', addressInvalid: '' });

// ---- What the database returns ----

export const SignatoryRowSchema = z.object({ id: z.uuid(), name: z.string(), title: z.string() });

export const PersonRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    emp_code: z.string(),
    title: z.string(),
    department: z.string(),
    join_date: Day,
    last_day: Day,
    exit_reason: z.enum(ExitReason).nullable(),
    pronouns: z.string().nullable(),
    status: z.string(),
    work_email: z.string(),
    personal_email: z.string().nullable(),
  })
  .transform((r): ExitPerson => ({
    employeeId: r.employee_id,
    name: r.name,
    empCode: r.emp_code,
    title: r.title,
    department: r.department,
    joinDate: r.join_date,
    lastDay: r.last_day,
    exitReason: r.exit_reason,
    pronouns: r.pronouns,
    status: r.status,
    workEmail: r.work_email,
    personalEmail: r.personal_email,
  }));

export const LetterRowSchema = z
  .object({
    kind: z.enum(LetterKind),
    heading: z.string(),
    body: z.string(),
    custom: z.boolean(),
    signatory_id: z.uuid().nullable(),
    signatory_name: z.string().nullable(),
    signatory_title: z.string().nullable(),
    approved_at: Time.nullable(),
    approved_by: z.string().nullable(),
    sent_at: Time.nullable(),
    document_id: z.uuid().nullable(),
  })
  .transform((r): Letter => ({
    kind: r.kind,
    heading: r.heading,
    body: r.body,
    custom: r.custom,
    signatory:
      r.signatory_id && r.signatory_name
        ? { id: r.signatory_id, name: r.signatory_name, title: r.signatory_title ?? '' }
        : null,
    approvedAt: r.approved_at,
    approvedBy: r.approved_by,
    sentAt: r.sent_at,
    documentId: r.document_id,
  }));

export const TemplateRowSchema = z.object({
  kind: z.enum(LetterKind),
  heading: z.string(),
  body: z.string(),
});

export const SettingsRowSchema = z
  .object({ company_name: z.string(), address: z.string(), signatory_id: z.uuid().nullable() })
  .transform((r) => ({
    letterhead: { companyName: r.company_name, address: r.address },
    signatoryId: r.signatory_id,
  }));

export const MineRowSchema = z
  .object({
    employee_id: z.uuid(),
    last_day: Day,
    personal_email: z.string().nullable(),
    relieving_approved: z.boolean(),
    relieving_sent: z.boolean(),
    experience_approved: z.boolean(),
    experience_sent: z.boolean(),
  })
  .transform((r): MyExit => ({
    employeeId: r.employee_id,
    lastDay: r.last_day,
    personalEmail: r.personal_email,
    relieving: { approved: r.relieving_approved, sent: r.relieving_sent },
    experience: { approved: r.experience_approved, sent: r.experience_sent },
  }));

export const DueRowSchema = z.object({ due: z.boolean().nullable() });
export const LeavingRowSchema = z.object({ leaving: z.boolean() });

/** A letter the daily job sends: the frozen wording, and who it's about. */
export const DueLetterRowSchema = z
  .object({
    letter_id: z.uuid(),
    kind: z.enum(LetterKind),
    heading: z.string(),
    body: z.string(),
    signatory_name: z.string().nullable(),
    signatory_title: z.string().nullable(),
    company_name: z.string(),
    address: z.string(),
  })
  .and(
    z.object({
      employee_id: z.uuid(),
      name: z.string(),
      emp_code: z.string(),
      title: z.string(),
      department: z.string(),
      join_date: Day,
      last_day: Day,
      exit_reason: z.enum(ExitReason).nullable(),
      pronouns: z.string().nullable(),
      status: z.string(),
      work_email: z.string(),
      personal_email: z.string().nullable(),
    }),
  );
export type DueLetterRow = z.infer<typeof DueLetterRowSchema>;

export const ReminderRowSchema = z.object({
  employee_id: z.uuid(),
  name: z.string(),
  last_day: Day,
  missing: z.number().int(),
});
export const RecipientRowSchema = z.object({ name: z.string(), email: z.string() });
