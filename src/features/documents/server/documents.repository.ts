import 'server-only';
import { randomUUID } from 'node:crypto';
import { callFn, execFn } from '@/server/db/call';
import { storage } from '@/server/storage/s3';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';
import {
  DOCUMENTS_STORAGE_PREFIX,
  FILE_EXTENSIONS,
  FILE_MAX_BYTES,
} from '../constants/documents.constants';
import {
  ActivityRowSchema,
  DocumentIdRowSchema,
  DocumentRowSchema,
  FileRowSchema,
  IdRowSchema,
  ReminderRowSchema,
  RequiredRowSchema,
  RequiredTypeRowSchema,
  TypeIdRowSchema,
  ViewerRowSchema,
  type AddDocumentValues,
  type DocumentsPage,
  type FileType,
  type RemoveDocumentInput,
  type RemoveRequiredTypeInput,
  type RequiredType,
  type RequiredTypeFormValues,
  type UpdateDocumentValues,
  type UploadTarget,
} from '../schemas/documents.schema';

export const documentsRepository = {
  async viewer(actorId: string) {
    const [row] = await callFn('documents_viewer', [actorId], ViewerRowSchema);
    if (!row) throw new Error('documents_viewer returned no row');
    return { canManage: row.can_manage, employeeId: row.employee_id };
  },

  /** One person's file. null: it isn't the viewer's to see (the route answers 404). */
  async page(actorId: string, employeeId: string): Promise<DocumentsPage | null> {
    const viewer = await this.viewer(actorId);
    if (!viewer.canManage && viewer.employeeId !== employeeId) return null;
    const [documents, required, activity] = await Promise.all([
      callFn('documents_list', [actorId, employeeId], DocumentRowSchema),
      callFn('documents_required', [actorId, employeeId], RequiredRowSchema),
      viewer.canManage
        ? callFn('documents_activity', [actorId, employeeId], ActivityRowSchema)
        : Promise.resolve([]),
    ]);
    return { employeeId, canManage: viewer.canManage, documents, required, activity };
  },

  /** The viewer's own file. null: they have no employee record (a bare admin login). */
  async mine(actorId: string): Promise<DocumentsPage | null> {
    const viewer = await this.viewer(actorId);
    if (!viewer.employeeId) return null;
    const page = await this.page(actorId, viewer.employeeId);
    // Their own page shows no activity log, even for HR.
    return page ? { ...page, activity: [] } : null;
  },

  requiredTypes(actorId: string): Promise<RequiredType[]> {
    return callFn('documents_required_types', [actorId], RequiredTypeRowSchema);
  },

  async requestUpload(actorId: string, contentType: FileType): Promise<UploadTarget> {
    // Never the file's own name in storage: it may hold personal details.
    const key = `${DOCUMENTS_STORAGE_PREFIX}/${randomUUID()}.${FILE_EXTENSIONS[contentType]}`;
    const [row] = await callFn('upload_create', [actorId, key, contentType], IdRowSchema);
    if (!row) throw new Error('upload_create returned no row');
    const target = await storage.createUpload(key, contentType, FILE_MAX_BYTES);
    return { uploadId: row.id, ...target };
  },

  async add(actorId: string, input: AddDocumentValues): Promise<{ documentId: string }> {
    const [row] = await callFn(
      'documents_add',
      [
        actorId,
        input.employeeId,
        input.category,
        input.title,
        input.requiredTypeId || null,
        input.uploadId,
        input.fileName,
        input.size,
      ],
      DocumentIdRowSchema,
    );
    if (!row) throw new Error('documents_add returned no row');
    return { documentId: row.document_id };
  },

  update(actorId: string, input: UpdateDocumentValues): Promise<void> {
    return execFn('documents_update', [
      actorId,
      input.documentId,
      input.category,
      input.title,
      input.requiredTypeId || null,
    ]);
  },

  remove(actorId: string, input: RemoveDocumentInput): Promise<void> {
    return execFn('documents_remove', [actorId, input.documentId]);
  },

  /** A short-lived link to the file, or null if it isn't the viewer's to open. */
  async fileUrl(actorId: string, documentId: string): Promise<string | null> {
    const [row] = await callFn('documents_file', [actorId, documentId], FileRowSchema);
    if (!row) return null;
    return storage.signedDownloadUrl(row.storage_key, row.file_name, true);
  },

  async saveRequiredType(actorId: string, input: RequiredTypeFormValues): Promise<{ id: string }> {
    const [row] = await callFn(
      'documents_required_save',
      [actorId, input.id || null, input.title, input.category],
      TypeIdRowSchema,
    );
    if (!row) throw new Error('documents_required_save returned no row');
    return { id: row.type_id };
  },

  removeRequiredType(actorId: string, input: RemoveRequiredTypeInput): Promise<void> {
    return execFn('documents_required_remove', [actorId, input.id]);
  },

  /** Claims today's reminder; null if the person can't sign in to read it. */
  async claimReminder(actorId: string, employeeId: string) {
    const [row] = await callFn(
      'documents_claim_reminder',
      [actorId, employeeId, todayIn(APP_TIME_ZONE)],
      ReminderRowSchema,
    );
    return row ?? null;
  },
};
