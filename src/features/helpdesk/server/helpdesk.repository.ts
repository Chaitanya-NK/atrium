import 'server-only';
import { randomUUID } from 'node:crypto';
import { callFn, jsonArg } from '@/server/db/call';
import { storage } from '@/server/storage/s3';
import {
  ATTACHMENT_EXTENSIONS,
  ATTACHMENT_MAX_BYTES,
  HELPDESK_STORAGE_PREFIX,
} from '../constants/helpdesk.constants';
import type { TicketTeam } from '../enums/helpdesk.enums';
import {
  AttachmentRowSchema,
  CreatedRowSchema,
  EventRowSchema,
  IdRowSchema,
  MessageRowSchema,
  MyTicketRowSchema,
  OptionsRowSchema,
  QueueRowSchema,
  RepliedRowSchema,
  TicketRowSchema,
  UpdatedRowSchema,
  type AttachmentType,
  type HelpdeskOptions,
  type MyTicket,
  type NewTicketValues,
  type NotifyList,
  type QueueTicket,
  type ReplyInput,
  type TicketDetail,
  type UpdateTicketInput,
  type UploadedFile,
  type UploadTarget,
} from '../schemas/helpdesk.schema';

const filesArg = (files: readonly UploadedFile[]) =>
  jsonArg(files.map((f) => ({ upload_id: f.uploadId, name: f.name, size: f.size })));

export const helpdeskRepository = {
  async options(actorId: string): Promise<HelpdeskOptions> {
    const [row] = await callFn('helpdesk_options', [actorId], OptionsRowSchema);
    if (!row) throw new Error('helpdesk_options returned no row');
    return row;
  },

  mine(actorId: string): Promise<MyTicket[]> {
    return callFn('helpdesk_my_tickets', [actorId], MyTicketRowSchema);
  },

  queue(actorId: string, team: TicketTeam): Promise<QueueTicket[]> {
    return callFn('helpdesk_queue', [actorId, team], QueueRowSchema);
  },

  /** null: no such ticket, or not the viewer's to see. */
  async get(actorId: string, ticketId: string): Promise<TicketDetail | null> {
    const [[t], messages, events] = await Promise.all([
      callFn('helpdesk_get', [actorId, ticketId], TicketRowSchema),
      callFn('helpdesk_messages', [actorId, ticketId], MessageRowSchema),
      callFn('helpdesk_events', [actorId, ticketId], EventRowSchema),
    ]);
    if (!t) return null;
    return {
      id: t.id,
      ref: t.ref,
      team: t.team,
      categoryId: t.category_id,
      category: t.category,
      subject: t.subject,
      status: t.status,
      priority: t.priority,
      requester: t.requester,
      requesterPlace: t.requester_place,
      earlier: t.earlier,
      assignee: t.assignee,
      asset: t.asset,
      createdAt: t.created_at,
      firstRepliedAt: t.first_replied_at,
      resolvedAt: t.resolved_at,
      isAgent: t.is_agent,
      isRequester: t.is_requester,
      teamPeople: t.team_people,
      messages,
      events,
    };
  },

  async requestUpload(actorId: string, contentType: AttachmentType): Promise<UploadTarget> {
    // Never use the file's own name in storage: it may hold paths, odd characters or personal details.
    const key = `${HELPDESK_STORAGE_PREFIX}/${randomUUID()}.${ATTACHMENT_EXTENSIONS[contentType]}`;
    const [row] = await callFn('upload_create', [actorId, key, contentType], IdRowSchema);
    if (!row) throw new Error('upload_create returned no row');
    const target = await storage.createUpload(key, contentType, ATTACHMENT_MAX_BYTES);
    return { uploadId: row.id, ...target };
  },

  async create(
    actorId: string,
    input: NewTicketValues,
  ): Promise<{ ticketId: string; ref: string; requester: string; notify: NotifyList }> {
    const [row] = await callFn(
      'helpdesk_create',
      [
        actorId,
        input.team,
        input.categoryId,
        input.priority,
        input.subject,
        input.body,
        input.assetId || null,
        filesArg(input.files),
      ],
      CreatedRowSchema,
    );
    if (!row) throw new Error('helpdesk_create returned no row');
    return { ticketId: row.ticket_id, ref: row.ref, requester: row.requester, notify: row.notify };
  },

  async reply(actorId: string, input: ReplyInput) {
    const [row] = await callFn(
      'helpdesk_reply',
      [actorId, input.ticketId, input.kind, input.body, input.status, filesArg(input.files)],
      RepliedRowSchema,
    );
    if (!row) throw new Error('helpdesk_reply returned no row');
    return row;
  },

  async update(actorId: string, input: UpdateTicketInput) {
    const [row] = await callFn(
      'helpdesk_update',
      [actorId, input.ticketId, input.status, input.priority, input.categoryId, input.assigneeId],
      UpdatedRowSchema,
    );
    if (!row) throw new Error('helpdesk_update returned no row');
    return row;
  },

  /** A short-lived link to one file, or null if the viewer may not have it. */
  async attachmentUrl(actorId: string, attachmentId: string): Promise<string | null> {
    const [row] = await callFn('helpdesk_attachment', [actorId, attachmentId], AttachmentRowSchema);
    if (!row) return null;
    const inline = row.content_type.startsWith('image/') || row.content_type === 'application/pdf';
    return storage.signedDownloadUrl(row.storage_key, row.file_name, inline);
  },
};
