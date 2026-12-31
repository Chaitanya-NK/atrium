import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { callFn, jsonArg } from '@/server/db/call';
import { storage } from '@/server/storage/s3';
import {
  CONCERN_STORAGE_PREFIX,
  FILE_EXTENSIONS,
  FILE_MAX_BYTES,
} from '../constants/concerns.constants';
import {
  CaseSchema,
  MineRowSchema,
  type CaseRef,
  type FileStartInput,
  type ReportInput,
} from '../schemas/concerns.schema';
import { newCaseCode } from './case-code';

/** A wrong code, or a case that isn't theirs: the same answer, so nothing is learned. */
export const NOT_FOUND = { found: false } as const;

export const concernsRepository = {
  /** Reports a concern. Anonymous ones get a case code, returned once and never stored. */
  async report(actorId: string, input: ReportInput) {
    const code = input.anonymous ? newCaseCode() : null;
    const [row] = await callFn(
      'rc_report',
      [actorId, jsonArg(input), code],
      z.object({ id: z.uuid() }),
    );
    if (!row) throw new Error('rc_report returned no row');
    return { id: row.id, code };
  },

  async mine(actorId: string) {
    return { concerns: await callFn('rc_mine', [actorId], MineRowSchema) };
  },

  async open(actorId: string, ref: CaseRef) {
    const [row] = await callFn(
      'rc_case',
      [actorId, ref.id, ref.code],
      z.object({ found: z.boolean(), data: z.unknown() }),
    );
    if (!row?.found) return NOT_FOUND;
    return { found: true as const, concern: CaseSchema.parse(row.data) };
  },

  async reply(actorId: string, ref: CaseRef, body: string) {
    const [row] = await callFn(
      'rc_reply',
      [actorId, ref.id, ref.code, body],
      z.object({ ok: z.boolean(), message_id: z.uuid().nullable() }),
    );
    if (!row?.ok || !row.message_id) return NOT_FOUND;
    return { found: true as const, messageId: row.message_id };
  },

  /** Starts one evidence file: a fresh key under concerns/, never the file's own name. */
  async startFile(actorId: string, input: FileStartInput) {
    const key = `${CONCERN_STORAGE_PREFIX}/${randomUUID()}.${FILE_EXTENSIONS[input.contentType]}`;
    const [row] = await callFn(
      'rc_file_add',
      [
        actorId,
        input.ref.id,
        input.ref.code,
        input.messageId,
        key,
        input.name,
        input.size,
        input.contentType,
      ],
      z.object({ ok: z.boolean(), file_id: z.uuid().nullable() }),
    );
    if (!row?.ok || !row.file_id) return NOT_FOUND;
    const target = await storage.createUpload(key, input.contentType, FILE_MAX_BYTES);
    return { found: true as const, fileId: row.file_id, ...target };
  },

  async fileReady(actorId: string, ref: CaseRef, fileId: string) {
    const [row] = await callFn(
      'rc_file_ready',
      [actorId, ref.id, ref.code, fileId],
      z.object({ ok: z.boolean() }),
    );
    return row?.ok ? { found: true as const } : NOT_FOUND;
  },

  /** A short-lived link to one file of the case. */
  async fileUrl(actorId: string, ref: CaseRef, fileId: string) {
    const [row] = await callFn(
      'rc_file',
      [actorId, ref.id, ref.code, fileId],
      z.object({
        ok: z.boolean(),
        storage_key: z.string().nullable(),
        file_name: z.string().nullable(),
        content_type: z.string().nullable(),
      }),
    );
    if (!row?.ok || !row.storage_key) return NOT_FOUND;
    const inline =
      (row.content_type ?? '').startsWith('image/') || row.content_type === 'application/pdf';
    const url = await storage.signedDownloadUrl(row.storage_key, row.file_name ?? 'file', inline);
    return { found: true as const, url };
  },
};
