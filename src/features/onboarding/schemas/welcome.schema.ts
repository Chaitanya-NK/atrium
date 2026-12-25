import { z } from 'zod';
import {
  ACCOUNT_PATTERN,
  ADDRESS_MAX,
  BANK_NAME_MAX,
  DOCUMENT_MAX_BYTES,
  DOCUMENT_MAX_FILES,
  DOCUMENT_TYPES,
  EMERGENCY_NAME_MAX,
  EMERGENCY_RELATION_MAX,
  HOLDER_MAX,
  IFSC_PATTERN,
  KEYBOARDS,
  KIT_EXTRAS,
  KIT_NOTE_MAX,
  PHONE_PATTERN,
  PLAN_DAYS,
  PLAN_DETAILS_MAX,
  PLAN_TITLE_MAX,
  TSHIRT_SIZES,
} from '../constants/onboarding.constants';
import { DocumentKind, OnboardingLink, OnboardingOwner } from '../enums/onboarding.enums';

const PersonSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  title: z.string(),
  photoVersion: z.number().nullable(),
});

export const WelcomeTaskSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  hint: z.string().nullable(),
  owner: z.enum(OnboardingOwner),
  dueDate: z.iso.date(),
  dueDays: z.number().int(),
  link: z.enum(OnboardingLink).nullable(),
  doneAt: z.iso.datetime({ offset: true }).nullable(),
});
export type WelcomeTask = z.infer<typeof WelcomeTaskSchema>;

export const JoinerDetailsSchema = z.object({
  address: z.string().nullable(),
  birthDate: z.iso.date().nullable(),
  phone: z.string().nullable(),
  emergencyName: z.string().nullable(),
  emergencyRelation: z.string().nullable(),
  emergencyPhone: z.string().nullable(),
  personalSavedAt: z.iso.datetime({ offset: true }).nullable(),
  bankHolder: z.string().nullable(),
  /** All anyone reads of the number here; HR and Finance can ask for the rest. */
  bankLast4: z.string().nullable(),
  bankIfsc: z.string().nullable(),
  bankName: z.string().nullable(),
  bankSavedAt: z.iso.datetime({ offset: true }).nullable(),
  canRevealBank: z.boolean(),
});
export type JoinerDetails = z.infer<typeof JoinerDetailsSchema>;

export const JoinerDocumentSchema = z.object({
  id: z.uuid(),
  kind: z.enum(DocumentKind),
  fileName: z.string(),
  size: z.number().int(),
  createdAt: z.iso.datetime({ offset: true }),
});
export type JoinerDocument = z.infer<typeof JoinerDocumentSchema>;

export const KitSchema = z.object({
  laptop: z.string(),
  laptopName: z.string(),
  tshirt: z.enum(TSHIRT_SIZES),
  keyboard: z.enum(KEYBOARDS),
  extras: z.array(z.enum(KIT_EXTRAS)),
  note: z.string().nullable(),
  updatedAt: z.iso.datetime({ offset: true }),
  /** They've started: the kit can't change now. */
  locked: z.boolean(),
});
export type Kit = z.infer<typeof KitSchema>;

export const KitLaptopSchema = z.object({
  key: z.string(),
  name: z.string(),
  specs: z.string().nullable(),
});
export type KitLaptop = z.infer<typeof KitLaptopSchema>;

/** What HR (or the joiner) reads of what the joiner sent. */
export const JoinerSchema = z.object({
  details: JoinerDetailsSchema,
  documents: z.array(JoinerDocumentSchema),
  kit: KitSchema.nullable(),
});
export type Joiner = z.infer<typeof JoinerSchema>;

export const WelcomeSchema = z.object({
  onboardingId: z.uuid(),
  person: PersonSchema,
  department: z.string(),
  team: z.string().nullable(),
  location: z.string(),
  startDate: z.iso.date(),
  manager: PersonSchema.nullable(),
  buddy: PersonSchema.nullable(),
  hr: PersonSchema.nullable(),
  hrEmail: z.string().nullable(),
  teamPeople: z.array(PersonSchema),
  teamSize: z.number().int(),
  todosTotal: z.number().int(),
  todosDone: z.number().int(),
  tasks: z.array(WelcomeTaskSchema),
  joiner: JoinerSchema,
  laptops: z.array(KitLaptopSchema),
  /** The manager's plan for the first five working days. */
  plan: z.array(
    z.object({
      day: z.number().int(),
      date: z.iso.date(),
      title: z.string().nullable(),
      details: z.string().nullable(),
    }),
  ),
});
export type Welcome = z.infer<typeof WelcomeSchema>;

// ---- What the browser sends ----

export const JoinerParamsSchema = z.object({ id: z.uuid() });

interface PersonalMessages {
  addressRequired: string;
  addressTooLong: string;
  birthDateRequired: string;
  phoneInvalid: string;
  emergencyNameRequired: string;
  emergencyNameTooLong: string;
  emergencyRelationRequired: string;
  emergencyRelationTooLong: string;
  emergencyPhoneInvalid: string;
}

export function personalFormSchema(m: PersonalMessages) {
  const phone = (message: string) => z.string().trim().regex(PHONE_PATTERN, message);
  return z.object({
    onboardingId: z.uuid(),
    address: z.string().trim().min(1, m.addressRequired).max(ADDRESS_MAX, m.addressTooLong),
    birthDate: z.iso.date(m.birthDateRequired),
    phone: phone(m.phoneInvalid),
    emergencyName: z
      .string()
      .trim()
      .min(1, m.emergencyNameRequired)
      .max(EMERGENCY_NAME_MAX, m.emergencyNameTooLong),
    emergencyRelation: z
      .string()
      .trim()
      .min(1, m.emergencyRelationRequired)
      .max(EMERGENCY_RELATION_MAX, m.emergencyRelationTooLong),
    emergencyPhone: phone(m.emergencyPhoneInvalid),
  });
}
export type PersonalFormInput = z.input<ReturnType<typeof personalFormSchema>>;
export type PersonalFormValues = z.output<ReturnType<typeof personalFormSchema>>;

interface BankMessages {
  holderRequired: string;
  holderTooLong: string;
  accountInvalid: string;
  accountMismatch: string;
  ifscInvalid: string;
  bankNameTooLong: string;
}

const digitsOnly = (v: string) => v.replace(/[\s-]/g, '');

export function bankFormSchema(m: BankMessages) {
  return z
    .object({
      onboardingId: z.uuid(),
      holderName: z.string().trim().min(1, m.holderRequired).max(HOLDER_MAX, m.holderTooLong),
      accountNumber: z
        .string()
        .transform(digitsOnly)
        .pipe(z.string().regex(ACCOUNT_PATTERN, m.accountInvalid)),
      confirmAccount: z.string().transform(digitsOnly),
      ifsc: z
        .string()
        .trim()
        .transform((v) => v.toUpperCase())
        .pipe(z.string().regex(IFSC_PATTERN, m.ifscInvalid)),
      bankName: z.string().trim().max(BANK_NAME_MAX, m.bankNameTooLong),
    })
    .refine((v) => v.accountNumber === v.confirmAccount, {
      path: ['confirmAccount'],
      message: m.accountMismatch,
    });
}
export type BankFormInput = z.input<ReturnType<typeof bankFormSchema>>;
export type BankFormValues = z.output<ReturnType<typeof bankFormSchema>>;

export const RequestDocumentUploadSchema = z.object({
  contentType: z.enum(DOCUMENT_TYPES),
  size: z.number().int().positive().max(DOCUMENT_MAX_BYTES),
});
export type DocumentType = (typeof DOCUMENT_TYPES)[number];
export type RequestDocumentUploadInput = z.infer<typeof RequestDocumentUploadSchema>;

export const UploadTargetSchema = z.object({
  uploadId: z.uuid(),
  url: z.string(),
  fields: z.record(z.string(), z.string()),
});
export type UploadTarget = z.infer<typeof UploadTargetSchema>;

export const AddDocumentsSchema = z.object({
  onboardingId: z.uuid(),
  kind: z.enum(DocumentKind),
  files: z
    .array(
      z.object({
        uploadId: z.uuid(),
        name: z.string().trim().min(1).max(200),
        size: z.number().int().positive().max(DOCUMENT_MAX_BYTES),
      }),
    )
    .min(1)
    .max(DOCUMENT_MAX_FILES),
});
export type AddDocumentsInput = z.infer<typeof AddDocumentsSchema>;

export const RemoveDocumentSchema = z.object({ documentId: z.uuid() });
export type RemoveDocumentInput = z.infer<typeof RemoveDocumentSchema>;

export function kitFormSchema(m: { laptopRequired: string; noteTooLong: string }) {
  return z.object({
    onboardingId: z.uuid(),
    laptop: z.string().min(1, m.laptopRequired),
    tshirt: z.enum(TSHIRT_SIZES),
    keyboard: z.enum(KEYBOARDS),
    extras: z.array(z.enum(KIT_EXTRAS)),
    note: z.string().trim().max(KIT_NOTE_MAX, m.noteTooLong),
  });
}
export type KitFormInput = z.input<ReturnType<typeof kitFormSchema>>;
export type KitFormValues = z.output<ReturnType<typeof kitFormSchema>>;

export const RevealBankSchema = z.object({ onboardingId: z.uuid() });
export type RevealBankInput = z.infer<typeof RevealBankSchema>;

// ---- What the database returns ----

const PersonRowSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    title: z.string(),
    photo_version: z.number().nullable(),
  })
  .transform((r) => ({ id: r.id, name: r.name, title: r.title, photoVersion: r.photo_version }));
const DateRowSchema = z.union([
  z.iso.date(),
  z.date().transform((d) => d.toISOString().slice(0, 10)),
]);
const TimeRowSchema = z.union([
  z.date().transform((d) => d.toISOString()),
  z.iso.datetime({ offset: true }),
]);

export const WelcomeRowSchema = z.object({
  onboarding_id: z.uuid(),
  person: PersonRowSchema,
  department: z.string(),
  team: z.string().nullable(),
  location: z.string(),
  start_date: DateRowSchema,
  manager: PersonRowSchema.nullable(),
  buddy: PersonRowSchema.nullable(),
  hr: PersonRowSchema.nullable(),
  hr_email: z.string().nullable(),
  team_people: z.array(PersonRowSchema),
  team_size: z.number().int(),
  todos_total: z.number().int(),
  todos_done: z.number().int(),
});

export const WelcomeTaskRowSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    hint: z.string().nullable(),
    owner: z.enum(OnboardingOwner),
    due_date: DateRowSchema,
    due_days: z.number().int(),
    link: z.enum(OnboardingLink).nullable(),
    done_at: TimeRowSchema.nullable(),
  })
  .transform((r): WelcomeTask => ({
    id: r.id,
    title: r.title,
    hint: r.hint,
    owner: r.owner,
    dueDate: r.due_date,
    dueDays: r.due_days,
    link: r.link,
    doneAt: r.done_at,
  }));

export const DetailsRowSchema = z
  .object({
    address: z.string().nullable(),
    birth_date: DateRowSchema.nullable(),
    phone: z.string().nullable(),
    emergency_name: z.string().nullable(),
    emergency_relation: z.string().nullable(),
    emergency_phone: z.string().nullable(),
    personal_saved_at: TimeRowSchema.nullable(),
    bank_holder: z.string().nullable(),
    bank_last4: z.string().nullable(),
    bank_ifsc: z.string().nullable(),
    bank_name: z.string().nullable(),
    bank_saved_at: TimeRowSchema.nullable(),
    can_reveal_bank: z.boolean(),
  })
  .transform((r): JoinerDetails => ({
    address: r.address,
    birthDate: r.birth_date,
    phone: r.phone,
    emergencyName: r.emergency_name,
    emergencyRelation: r.emergency_relation,
    emergencyPhone: r.emergency_phone,
    personalSavedAt: r.personal_saved_at,
    bankHolder: r.bank_holder,
    bankLast4: r.bank_last4,
    bankIfsc: r.bank_ifsc,
    bankName: r.bank_name,
    bankSavedAt: r.bank_saved_at,
    canRevealBank: r.can_reveal_bank,
  }));

export const DocumentRowSchema = z
  .object({
    id: z.uuid(),
    kind: z.enum(DocumentKind),
    file_name: z.string(),
    size_bytes: z.number().int(),
    created_at: TimeRowSchema,
  })
  .transform((r): JoinerDocument => ({
    id: r.id,
    kind: r.kind,
    fileName: r.file_name,
    size: r.size_bytes,
    createdAt: r.created_at,
  }));

export const KitRowSchema = z
  .object({
    laptop: z.string(),
    laptop_name: z.string(),
    tshirt: z.enum(TSHIRT_SIZES),
    keyboard: z.enum(KEYBOARDS),
    extras: z.array(z.enum(KIT_EXTRAS)),
    note: z.string().nullable(),
    updated_at: TimeRowSchema,
    locked: z.boolean(),
  })
  .transform((r): Kit => ({
    laptop: r.laptop,
    laptopName: r.laptop_name,
    tshirt: r.tshirt,
    keyboard: r.keyboard,
    extras: r.extras,
    note: r.note,
    updatedAt: r.updated_at,
    locked: r.locked,
  }));

export const DocumentFileRowSchema = z.object({
  storage_key: z.string(),
  file_name: z.string(),
  content_type: z.string(),
});
export const CipherRowSchema = z.object({ account_cipher: z.string() });
export const IdRowSchema = z.object({ id: z.uuid() });

// ---- The first-week plan ----

export const PlanDaySchema = z.object({
  day: z.number().int(),
  date: z.iso.date(),
  /** null: nothing planned for this day yet. */
  title: z.string().nullable(),
  details: z.string().nullable(),
});
export type PlanDay = z.infer<typeof PlanDaySchema>;
export const PlanSchema = z.object({ days: z.array(PlanDaySchema), canEdit: z.boolean() });
export type Plan = z.infer<typeof PlanSchema>;

export const PlanRowSchema = z.object({
  day: z.number().int(),
  on_date: DateRowSchema,
  title: z.string().nullable(),
  details: z.string().nullable(),
  can_edit: z.boolean(),
});

export function planFormSchema(m: {
  titleTooLong: string;
  detailsTooLong: string;
  titleRequired: string;
}) {
  return z.object({
    onboardingId: z.uuid(),
    days: z
      .array(
        z
          .object({
            day: z.number().int().min(1).max(PLAN_DAYS),
            title: z.string().trim().max(PLAN_TITLE_MAX, m.titleTooLong),
            details: z.string().trim().max(PLAN_DETAILS_MAX, m.detailsTooLong),
          })
          .refine((d) => d.title !== '' || d.details === '', {
            path: ['title'],
            message: m.titleRequired,
          }),
      )
      .max(PLAN_DAYS),
  });
}
export type PlanFormInput = z.input<ReturnType<typeof planFormSchema>>;
export type PlanFormValues = z.output<ReturnType<typeof planFormSchema>>;
