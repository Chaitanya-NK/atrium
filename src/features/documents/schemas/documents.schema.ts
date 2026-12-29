import { z } from 'zod';
import {
  FILE_MAX_BYTES,
  FILE_TYPES,
  REQUIRED_TITLE_MAX,
  TITLE_MAX,
} from '../constants/documents.constants';
import { DocumentCategory, DocumentSource } from '../enums/documents.enums';

export const DocumentSchema = z.object({
  id: z.uuid(),
  category: z.enum(DocumentCategory),
  title: z.string(),
  requiredTypeId: z.uuid().nullable(),
  fileName: z.string(),
  size: z.number().int(),
  source: z.enum(DocumentSource),
  addedBy: z.string().nullable(),
  addedByMe: z.boolean(),
  createdAt: z.iso.datetime({ offset: true }),
  canRemove: z.boolean(),
});
export type EmployeeDocument = z.infer<typeof DocumentSchema>;

export const RequiredItemSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  category: z.enum(DocumentCategory),
  /** When they first had one; null: missing. */
  since: z.iso.datetime({ offset: true }).nullable(),
});
export type RequiredItem = z.infer<typeof RequiredItemSchema>;

export const ActivitySchema = z.object({
  kind: z.enum(['added', 'changed', 'removed']),
  title: z.string(),
  actor: z.string().nullable(),
  createdAt: z.iso.datetime({ offset: true }),
});
export type DocumentActivity = z.infer<typeof ActivitySchema>;

export const DocumentsPageSchema = z.object({
  employeeId: z.uuid(),
  canManage: z.boolean(),
  documents: z.array(DocumentSchema),
  required: z.array(RequiredItemSchema),
  /** HR only; empty for the person themselves. */
  activity: z.array(ActivitySchema),
});
export type DocumentsPage = z.infer<typeof DocumentsPageSchema>;

export const RequiredTypeSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  category: z.enum(DocumentCategory),
});
export type RequiredType = z.infer<typeof RequiredTypeSchema>;
export const RequiredTypesSchema = z.object({ types: z.array(RequiredTypeSchema) });

// ---- What the browser sends ----

export const PersonParamsSchema = z.object({ id: z.uuid() });

export const RequestUploadSchema = z.object({
  contentType: z.enum(FILE_TYPES),
  size: z.number().int().positive().max(FILE_MAX_BYTES),
});
export type FileType = (typeof FILE_TYPES)[number];
export type RequestUploadInput = z.infer<typeof RequestUploadSchema>;

export const UploadTargetSchema = z.object({
  uploadId: z.uuid(),
  url: z.string(),
  fields: z.record(z.string(), z.string()),
});
export type UploadTarget = z.infer<typeof UploadTargetSchema>;

interface DocumentMessages {
  titleRequired: string;
  titleTooLong: string;
}

const details = (m: DocumentMessages) => ({
  category: z.enum(DocumentCategory),
  title: z.string().trim().min(1, m.titleRequired).max(TITLE_MAX, m.titleTooLong),
  /** '': not one of the required documents. */
  requiredTypeId: z.uuid().or(z.literal('')),
});

/** The details typed in the dialog; the file is added to them when it has gone up. */
export function documentFormSchema(m: DocumentMessages) {
  return z.object(details(m));
}
export type DocumentFormInput = z.input<ReturnType<typeof documentFormSchema>>;

export function addDocumentSchema(m: DocumentMessages) {
  return z.object({
    employeeId: z.uuid(),
    ...details(m),
    uploadId: z.uuid(),
    fileName: z.string().trim().min(1).max(200),
    size: z.number().int().positive().max(FILE_MAX_BYTES),
  });
}
export type AddDocumentInput = z.input<ReturnType<typeof addDocumentSchema>>;
export type AddDocumentValues = z.output<ReturnType<typeof addDocumentSchema>>;

export function updateDocumentSchema(m: DocumentMessages) {
  return z.object({ documentId: z.uuid(), ...details(m) });
}
export type UpdateDocumentInput = z.input<ReturnType<typeof updateDocumentSchema>>;
export type UpdateDocumentValues = z.output<ReturnType<typeof updateDocumentSchema>>;

export const RemoveDocumentSchema = z.object({ documentId: z.uuid() });
export type RemoveDocumentInput = z.infer<typeof RemoveDocumentSchema>;

export function requiredTypeFormSchema(m: DocumentMessages) {
  return z.object({
    /** '': a new one. */
    id: z.uuid().or(z.literal('')),
    title: z.string().trim().min(1, m.titleRequired).max(REQUIRED_TITLE_MAX, m.titleTooLong),
    category: z.enum(DocumentCategory),
  });
}
export type RequiredTypeFormInput = z.input<ReturnType<typeof requiredTypeFormSchema>>;
export type RequiredTypeFormValues = z.output<ReturnType<typeof requiredTypeFormSchema>>;

export const RemoveRequiredTypeSchema = z.object({ id: z.uuid() });
export type RemoveRequiredTypeInput = z.infer<typeof RemoveRequiredTypeSchema>;

export const RemindSchema = z.object({ employeeId: z.uuid() });
export type RemindInput = z.infer<typeof RemindSchema>;

// ---- What the database returns ----

const TimeRowSchema = z.union([
  z.date().transform((d) => d.toISOString()),
  z.iso.datetime({ offset: true }),
]);

export const ViewerRowSchema = z.object({
  can_manage: z.boolean(),
  employee_id: z.uuid().nullable(),
});

export const DocumentRowSchema = z
  .object({
    id: z.uuid(),
    category: z.enum(DocumentCategory),
    title: z.string(),
    required_type_id: z.uuid().nullable(),
    file_name: z.string(),
    size_bytes: z.number().int(),
    source: z.enum(DocumentSource),
    added_by: z.string().nullable(),
    added_by_me: z.boolean().nullable(),
    created_at: TimeRowSchema,
    can_remove: z.boolean(),
  })
  .transform((r): EmployeeDocument => ({
    id: r.id,
    category: r.category,
    title: r.title,
    requiredTypeId: r.required_type_id,
    fileName: r.file_name,
    size: r.size_bytes,
    source: r.source,
    addedBy: r.added_by,
    addedByMe: r.added_by_me ?? false,
    createdAt: r.created_at,
    canRemove: r.can_remove,
  }));

export const RequiredRowSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    category: z.enum(DocumentCategory),
    since: TimeRowSchema.nullable(),
  })
  .transform((r): RequiredItem => r);

export const ActivityRowSchema = z
  .object({
    kind: z.enum(['added', 'changed', 'removed']),
    title: z.string(),
    actor: z.string().nullable(),
    created_at: TimeRowSchema,
  })
  .transform((r): DocumentActivity => ({
    kind: r.kind,
    title: r.title,
    actor: r.actor,
    createdAt: r.created_at,
  }));

export const RequiredTypeRowSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    category: z.enum(DocumentCategory),
    sort_order: z.number(),
  })
  .transform((r): RequiredType => ({ id: r.id, title: r.title, category: r.category }));

export const FileRowSchema = z.object({
  storage_key: z.string(),
  file_name: z.string(),
  content_type: z.string(),
});
export const IdRowSchema = z.object({ id: z.uuid() });
export const DocumentIdRowSchema = z.object({ document_id: z.uuid() });
export const TypeIdRowSchema = z.object({ type_id: z.uuid() });
export const ReminderRowSchema = z.object({
  name: z.string(),
  email: z.email(),
  missing: z.array(z.string()),
});
