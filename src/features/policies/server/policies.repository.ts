import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { callFn, execFn } from '@/server/db/call';
import { storage } from '@/server/storage/s3';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';
import { PDF_MAX_BYTES, POLICIES_STORAGE_PREFIX } from '../constants/policies.constants';
import {
  AdminRowRowSchema,
  FileRowSchema,
  IdRowSchema,
  PendingRowSchema,
  PolicyIdRowSchema,
  ReminderRowSchema,
  SummaryRowSchema,
  VersionNumberRowSchema,
  VersionRowSchema,
  type AckInput,
  type AdminRow,
  type CreatePolicyValues,
  type PendingPerson,
  type PolicyDetail,
  type PolicyList,
  type PublishVersionValues,
  type RetireInput,
  type UpdatePolicyValues,
  type UploadTarget,
} from '../schemas/policies.schema';
const today = () => todayIn(APP_TIME_ZONE);
const ViewerRowSchema = z.object({ can_manage: z.boolean() });

export const policiesRepository = {
  async canManage(actorId: string): Promise<boolean> {
    const [row] = await callFn('policies_viewer', [actorId], ViewerRowSchema);
    return row?.can_manage ?? false;
  },

  async list(actorId: string): Promise<PolicyList> {
    const [policies, canManage] = await Promise.all([
      callFn('policies_list', [actorId], SummaryRowSchema),
      this.canManage(actorId),
    ]);
    return { policies, canManage };
  },

  /** null: no such policy (or retired, for anyone but HR). */
  async detail(actorId: string, policyId: string): Promise<PolicyDetail | null> {
    const [list, versions] = await Promise.all([
      callFn('policies_list', [actorId], SummaryRowSchema),
      callFn('policies_versions', [actorId, policyId], VersionRowSchema),
    ]);
    const policy = list.find((p) => p.id === policyId);
    return policy && versions.length > 0 ? { policy, versions } : null;
  },

  /** null: not HR. */
  async adminList(actorId: string): Promise<AdminRow[] | null> {
    if (!(await this.canManage(actorId))) return null;
    return callFn('policies_admin_list', [actorId], AdminRowRowSchema);
  },

  /** null: not HR. */
  async pending(actorId: string, policyId: string): Promise<PendingPerson[] | null> {
    if (!(await this.canManage(actorId))) return null;
    return callFn('policies_pending_people', [actorId, policyId], PendingRowSchema);
  },

  ack(actorId: string, input: AckInput): Promise<void> {
    return execFn('policies_ack', [actorId, input.policyId, input.version]);
  },

  /** A short-lived link to a version's PDF, or null if it isn't the viewer's to read. */
  async fileUrl(actorId: string, versionId: string, download: boolean): Promise<string | null> {
    const [row] = await callFn('policies_file', [actorId, versionId], FileRowSchema);
    if (!row) return null;
    return storage.signedDownloadUrl(row.storage_key, row.file_name, !download);
  },

  async requestUpload(actorId: string): Promise<UploadTarget> {
    const key = `${POLICIES_STORAGE_PREFIX}/${randomUUID()}.pdf`;
    const [row] = await callFn('upload_create', [actorId, key, 'application/pdf'], IdRowSchema);
    if (!row) throw new Error('upload_create returned no row');
    const target = await storage.createUpload(key, 'application/pdf', PDF_MAX_BYTES);
    return { uploadId: row.id, ...target };
  },

  async create(actorId: string, input: CreatePolicyValues): Promise<{ policyId: string }> {
    const [row] = await callFn(
      'policies_create',
      [
        actorId,
        input.title,
        input.category,
        input.needsAck,
        input.uploadId,
        input.fileName,
        input.size,
        input.confirmBy || null,
        today(),
      ],
      PolicyIdRowSchema,
    );
    if (!row) throw new Error('policies_create returned no row');
    return { policyId: row.policy_id };
  },

  async publish(actorId: string, input: PublishVersionValues): Promise<{ version: number }> {
    const [row] = await callFn(
      'policies_publish_version',
      [
        actorId,
        input.policyId,
        input.uploadId,
        input.fileName,
        input.size,
        input.changes || null,
        input.asksAgain,
        input.confirmBy || null,
        today(),
      ],
      VersionNumberRowSchema,
    );
    if (!row) throw new Error('policies_publish_version returned no row');
    return { version: row.version };
  },

  update(actorId: string, input: UpdatePolicyValues): Promise<void> {
    return execFn('policies_update', [
      actorId,
      input.policyId,
      input.title,
      input.category,
      input.needsAck,
    ]);
  },

  setRetired(actorId: string, input: RetireInput): Promise<void> {
    return execFn('policies_set_retired', [actorId, input.policyId, input.retired]);
  },

  claimReminder(actorId: string, policyId: string) {
    return callFn('policies_claim_reminder', [actorId, policyId, today()], ReminderRowSchema);
  },
};
