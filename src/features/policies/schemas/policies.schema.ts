import { z } from 'zod';
import { CHANGES_MAX, PDF_MAX_BYTES, POLICY_TITLE_MAX } from '../constants/policies.constants';
import { PolicyCategory, PolicyState } from '../enums/policies.enums';

export const PolicySummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  category: z.enum(PolicyCategory),
  needsAck: z.boolean(),
  version: z.number().int(),
  versionId: z.uuid(),
  publishedAt: z.iso.datetime({ offset: true }),
  confirmBy: z.iso.date().nullable(),
  state: z.enum(PolicyState),
  ackedAt: z.iso.datetime({ offset: true }).nullable(),
  /** Due again because a newer version asked everyone. */
  newVersion: z.boolean(),
  retired: z.boolean(),
});
export type PolicySummary = z.infer<typeof PolicySummarySchema>;
export const PolicyListSchema = z.object({
  policies: z.array(PolicySummarySchema),
  canManage: z.boolean(),
});
export type PolicyList = z.infer<typeof PolicyListSchema>;

export const PolicyVersionSchema = z.object({
  id: z.uuid(),
  version: z.number().int(),
  fileName: z.string(),
  changes: z.string().nullable(),
  asksAgain: z.boolean(),
  confirmBy: z.iso.date().nullable(),
  publishedAt: z.iso.datetime({ offset: true }),
  publishedBy: z.string().nullable(),
  ackedAt: z.iso.datetime({ offset: true }).nullable(),
});
export type PolicyVersion = z.infer<typeof PolicyVersionSchema>;

export const PolicyDetailSchema = z.object({
  policy: PolicySummarySchema,
  versions: z.array(PolicyVersionSchema),
});
export type PolicyDetail = z.infer<typeof PolicyDetailSchema>;

export const AdminRowSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  category: z.enum(PolicyCategory),
  needsAck: z.boolean(),
  version: z.number().int(),
  publishedAt: z.iso.datetime({ offset: true }),
  confirmBy: z.iso.date().nullable(),
  confirmed: z.number().int(),
  total: z.number().int(),
  retired: z.boolean(),
});
export type AdminRow = z.infer<typeof AdminRowSchema>;
export const AdminListSchema = z.object({ rows: z.array(AdminRowSchema) });

export const PendingPersonSchema = z.object({
  person: z.object({
    id: z.uuid(),
    name: z.string(),
    title: z.string(),
    photoVersion: z.number().nullable(),
  }),
  department: z.string(),
  status: z.string(),
  joining: z.boolean(),
});
export type PendingPerson = z.infer<typeof PendingPersonSchema>;
export const PendingSchema = z.object({ people: z.array(PendingPersonSchema) });

// ---- What the browser sends ----

export const IdParamsSchema = z.object({ id: z.uuid() });

export const RequestUploadSchema = z.object({
  contentType: z.literal('application/pdf'),
  size: z.number().int().positive().max(PDF_MAX_BYTES),
});
export type RequestUploadInput = z.infer<typeof RequestUploadSchema>;
export const UploadTargetSchema = z.object({
  uploadId: z.uuid(),
  url: z.string(),
  fields: z.record(z.string(), z.string()),
});
export type UploadTarget = z.infer<typeof UploadTargetSchema>;

export const AckSchema = z.object({ policyId: z.uuid(), version: z.number().int().positive() });
export type AckInput = z.infer<typeof AckSchema>;

const file = {
  uploadId: z.uuid(),
  fileName: z.string().trim().min(1).max(200),
  size: z.number().int().positive().max(PDF_MAX_BYTES),
};

interface PolicyMessages {
  titleRequired: string;
  titleTooLong: string;
  changesTooLong: string;
}

/** The fields typed in the new-policy dialog (the file goes up first, then joins them). */
export function policyFormSchema(m: PolicyMessages) {
  return z.object({
    title: z.string().trim().min(1, m.titleRequired).max(POLICY_TITLE_MAX, m.titleTooLong),
    category: z.enum(PolicyCategory),
    needsAck: z.boolean(),
    /** '': no date. */
    confirmBy: z.iso.date().or(z.literal('')),
  });
}
export type PolicyFormInput = z.input<ReturnType<typeof policyFormSchema>>;

export function createPolicySchema(m: PolicyMessages) {
  return policyFormSchema(m).extend(file);
}
export type CreatePolicyInput = z.input<ReturnType<typeof createPolicySchema>>;
export type CreatePolicyValues = z.output<ReturnType<typeof createPolicySchema>>;

export function versionFormSchema(m: PolicyMessages) {
  return z.object({
    changes: z.string().trim().max(CHANGES_MAX, m.changesTooLong),
    asksAgain: z.boolean(),
    confirmBy: z.iso.date().or(z.literal('')),
  });
}
export type VersionFormInput = z.input<ReturnType<typeof versionFormSchema>>;

export function publishVersionSchema(m: PolicyMessages) {
  return versionFormSchema(m).extend({ policyId: z.uuid(), ...file });
}
export type PublishVersionInput = z.input<ReturnType<typeof publishVersionSchema>>;
export type PublishVersionValues = z.output<ReturnType<typeof publishVersionSchema>>;

export function updatePolicySchema(m: PolicyMessages) {
  return z.object({
    policyId: z.uuid(),
    title: z.string().trim().min(1, m.titleRequired).max(POLICY_TITLE_MAX, m.titleTooLong),
    category: z.enum(PolicyCategory),
    needsAck: z.boolean(),
  });
}
export type UpdatePolicyInput = z.input<ReturnType<typeof updatePolicySchema>>;
export type UpdatePolicyValues = z.output<ReturnType<typeof updatePolicySchema>>;

export const RetireSchema = z.object({ policyId: z.uuid(), retired: z.boolean() });
export type RetireInput = z.infer<typeof RetireSchema>;

export const RemindSchema = z.object({ policyId: z.uuid() });
export type RemindInput = z.infer<typeof RemindSchema>;

// ---- What the database returns ----

const Time = z.union([
  z.date().transform((d) => d.toISOString()),
  z.iso.datetime({ offset: true }),
]);
const Day = z.union([z.iso.date(), z.date().transform((d) => d.toISOString().slice(0, 10))]);

export const SummaryRowSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    category: z.enum(PolicyCategory),
    needs_ack: z.boolean(),
    version: z.number().int(),
    version_id: z.uuid(),
    published_at: Time,
    confirm_by: Day.nullable(),
    state: z.enum(PolicyState),
    acked_at: Time.nullable(),
    new_version: z.boolean(),
    retired: z.boolean(),
  })
  .transform((r): PolicySummary => ({
    id: r.id,
    title: r.title,
    category: r.category,
    needsAck: r.needs_ack,
    version: r.version,
    versionId: r.version_id,
    publishedAt: r.published_at,
    confirmBy: r.confirm_by,
    state: r.state,
    ackedAt: r.acked_at,
    newVersion: r.new_version,
    retired: r.retired,
  }));

export const VersionRowSchema = z
  .object({
    id: z.uuid(),
    version: z.number().int(),
    file_name: z.string(),
    changes: z.string().nullable(),
    asks_again: z.boolean(),
    confirm_by: Day.nullable(),
    published_at: Time,
    published_by: z.string().nullable(),
    acked_at: Time.nullable(),
  })
  .transform((r): PolicyVersion => ({
    id: r.id,
    version: r.version,
    fileName: r.file_name,
    changes: r.changes,
    asksAgain: r.asks_again,
    confirmBy: r.confirm_by,
    publishedAt: r.published_at,
    publishedBy: r.published_by,
    ackedAt: r.acked_at,
  }));

export const AdminRowRowSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    category: z.enum(PolicyCategory),
    needs_ack: z.boolean(),
    version: z.number().int(),
    published_at: Time,
    confirm_by: Day.nullable(),
    confirmed: z.number().int(),
    total: z.number().int(),
    retired: z.boolean(),
  })
  .transform((r): AdminRow => ({
    id: r.id,
    title: r.title,
    category: r.category,
    needsAck: r.needs_ack,
    version: r.version,
    publishedAt: r.published_at,
    confirmBy: r.confirm_by,
    confirmed: r.confirmed,
    total: r.total,
    retired: r.retired,
  }));

export const PendingRowSchema = z
  .object({
    person: z.object({
      id: z.uuid(),
      name: z.string(),
      title: z.string(),
      photo_version: z.number().nullable(),
    }),
    department: z.string(),
    status: z.string(),
    joining: z.boolean(),
  })
  .transform((r): PendingPerson => ({
    person: {
      id: r.person.id,
      name: r.person.name,
      title: r.person.title,
      photoVersion: r.person.photo_version,
    },
    department: r.department,
    status: r.status,
    joining: r.joining,
  }));

export const FileRowSchema = z.object({
  storage_key: z.string(),
  file_name: z.string(),
  content_type: z.string(),
});
export const IdRowSchema = z.object({ id: z.uuid() });
export const PolicyIdRowSchema = z.object({ policy_id: z.uuid() });
export const VersionNumberRowSchema = z.object({ version: z.number().int() });
export const DueRowSchema = z.object({ due: z.number().int() });
export const ReminderRowSchema = z.object({
  name: z.string(),
  email: z.email(),
  title: z.string(),
  version: z.number().int(),
  confirm_by: Day.nullable(),
});
