import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { callFn, execFn, jsonArg } from '@/server/db/call';
import { bankCipher } from '@/server/crypto/bank-cipher';
import { storage } from '@/server/storage/s3';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';
import {
  DOCUMENT_EXTENSIONS,
  DOCUMENT_MAX_BYTES,
  ONBOARDING_STORAGE_PREFIX,
} from '../constants/onboarding.constants';
import {
  CipherRowSchema,
  DetailsRowSchema,
  DocumentFileRowSchema,
  DocumentRowSchema,
  IdRowSchema,
  KitLaptopSchema,
  KitRowSchema,
  PlanRowSchema,
  WelcomeRowSchema,
  WelcomeTaskRowSchema,
  type AddDocumentsInput,
  type BankFormValues,
  type DocumentType,
  type Joiner,
  type KitFormValues,
  type PersonalFormValues,
  type Plan,
  type PlanFormValues,
  type RemoveDocumentInput,
  type UploadTarget,
  type Welcome,
} from '../schemas/welcome.schema';

const today = () => todayIn(APP_TIME_ZONE);

const DayRowSchema = z.union([
  z.iso.date(),
  z.date().transform((d) => d.toISOString().slice(0, 10)),
]);
const ReadyRowSchema = z.object({
  manager_id: z.uuid(),
  name: z.string(),
  email: z.email(),
  joiner: z.string(),
  start_date: DayRowSchema,
});
const BuddyRowSchema = z.object({
  name: z.string(),
  email: z.email(),
  joiner: z.string(),
  title: z.string(),
  location: z.string(),
  manager: z.string().nullable(),
  start_date: DayRowSchema,
  tasks: z.array(z.object({ title: z.string(), due_date: z.iso.date() })),
});
export type ReadyEmailRow = z.infer<typeof ReadyRowSchema>;
export type BuddyEmailRow = z.infer<typeof BuddyRowSchema>;

export const welcomeRepository = {
  /** What the joiner (or HR) reads of what the joiner sent. Throws 403 for anyone else. */
  async joiner(actorId: string, onboardingId: string): Promise<Joiner> {
    const [[details], documents, [kit]] = await Promise.all([
      callFn('onboarding_details', [actorId, onboardingId], DetailsRowSchema),
      callFn('onboarding_document_list', [actorId, onboardingId], DocumentRowSchema),
      callFn('onboarding_kit', [actorId, onboardingId, today()], KitRowSchema),
    ]);
    if (!details) throw new Error('onboarding_details returned no row');
    return { details, documents, kit: kit ?? null };
  },

  /** null: the viewer isn't joining (or their first month is over). */
  async welcome(actorId: string): Promise<Welcome | null> {
    const [row] = await callFn('onboarding_welcome', [actorId, today()], WelcomeRowSchema);
    if (!row) return null;
    const [tasks, joiner, laptops, plan] = await Promise.all([
      callFn('onboarding_welcome_tasks', [actorId, row.onboarding_id], WelcomeTaskRowSchema),
      this.joiner(actorId, row.onboarding_id),
      callFn('onboarding_kit_laptops', [actorId], KitLaptopSchema),
      this.plan(actorId, row.onboarding_id),
    ]);
    return {
      onboardingId: row.onboarding_id,
      person: row.person,
      department: row.department,
      team: row.team,
      location: row.location,
      startDate: row.start_date,
      manager: row.manager,
      buddy: row.buddy,
      hr: row.hr,
      hrEmail: row.hr_email,
      teamPeople: row.team_people,
      teamSize: row.team_size,
      todosTotal: row.todos_total,
      todosDone: row.todos_done,
      tasks,
      joiner,
      laptops,
      plan: plan.days,
    };
  },

  /** The first five working days, planned or not. Throws 403 unless joiner, manager or HR. */
  async plan(actorId: string, onboardingId: string): Promise<Plan> {
    const rows = await callFn('onboarding_plan', [actorId, onboardingId], PlanRowSchema);
    return {
      days: rows.map((r) => ({ day: r.day, date: r.on_date, title: r.title, details: r.details })),
      canEdit: rows[0]?.can_edit ?? false,
    };
  },

  savePlan(actorId: string, input: PlanFormValues): Promise<void> {
    return execFn('onboarding_save_plan', [
      actorId,
      input.onboardingId,
      jsonArg(input.days.map((d) => ({ day: d.day, title: d.title, details: d.details }))),
    ]);
  },

  /** Claims the "ready" email to the manager if the joiner has just done every early to-do. */
  async claimReadyEmail(actorId: string, onboardingId: string) {
    const [row] = await callFn(
      'onboarding_claim_ready_email',
      [actorId, onboardingId, today()],
      ReadyRowSchema,
    );
    return row ?? null;
  },

  /** Who to tell about being picked as a buddy (null: no buddy, or not the viewer's to ask). */
  async buddyEmail(actorId: string, onboardingId: string) {
    const [row] = await callFn('onboarding_buddy_email', [actorId, onboardingId], BuddyRowSchema);
    return row ?? null;
  },

  savePersonal(actorId: string, input: PersonalFormValues): Promise<void> {
    return execFn('onboarding_save_personal', [
      actorId,
      input.onboardingId,
      input.address,
      input.birthDate,
      input.phone,
      input.emergencyName,
      input.emergencyRelation,
      input.emergencyPhone,
      today(),
    ]);
  },

  /**
   * The account number is encrypted here; the database stores only the cipher and last four.
   * false: BANK_DETAILS_KEY isn't in the secret yet, so nothing was saved.
   */
  async saveBank(actorId: string, input: BankFormValues): Promise<boolean> {
    const cipher = await bankCipher.seal(input.accountNumber);
    if (!cipher) return false;
    await execFn('onboarding_save_bank', [
      actorId,
      input.onboardingId,
      input.holderName,
      cipher,
      input.accountNumber.slice(-4),
      input.ifsc,
      input.bankName || null,
    ]);
    return true;
  },

  /** null: no number saved with today's key (or none at all). */
  async revealBank(actorId: string, onboardingId: string): Promise<string | null> {
    const [row] = await callFn('onboarding_bank_cipher', [actorId, onboardingId], CipherRowSchema);
    return row ? bankCipher.open(row.account_cipher) : null;
  },

  async requestUpload(actorId: string, contentType: DocumentType): Promise<UploadTarget> {
    // Never the file's own name in storage: it may hold personal details.
    const key = `${ONBOARDING_STORAGE_PREFIX}/${randomUUID()}.${DOCUMENT_EXTENSIONS[contentType]}`;
    const [row] = await callFn('upload_create', [actorId, key, contentType], IdRowSchema);
    if (!row) throw new Error('upload_create returned no row');
    const target = await storage.createUpload(key, contentType, DOCUMENT_MAX_BYTES);
    return { uploadId: row.id, ...target };
  },

  addDocuments(actorId: string, input: AddDocumentsInput): Promise<void> {
    return execFn('onboarding_add_documents', [
      actorId,
      input.onboardingId,
      input.kind,
      jsonArg(input.files.map((f) => ({ upload_id: f.uploadId, name: f.name, size: f.size }))),
    ]);
  },

  removeDocument(actorId: string, input: RemoveDocumentInput): Promise<void> {
    return execFn('onboarding_remove_document', [actorId, input.documentId]);
  },

  /** A short-lived link to the file, or null if it isn't the viewer's to open. */
  async documentUrl(actorId: string, documentId: string): Promise<string | null> {
    const [row] = await callFn('onboarding_document', [actorId, documentId], DocumentFileRowSchema);
    if (!row) return null;
    return storage.signedDownloadUrl(row.storage_key, row.file_name, true);
  },

  saveKit(actorId: string, input: KitFormValues): Promise<void> {
    return execFn('onboarding_save_kit', [
      actorId,
      input.onboardingId,
      input.laptop,
      input.tshirt,
      input.keyboard,
      input.extras,
      input.note || null,
      today(),
    ]);
  },
};
