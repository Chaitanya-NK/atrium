import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { callFn, execFn, jsonArg } from '@/server/db/call';
import { storage } from '@/server/storage/s3';
import {
  FILE_EXTENSIONS,
  FILE_MAX_BYTES,
  IMAGE_EXTENSIONS,
  IMAGE_MAX_BYTES,
  KB_STORAGE_PREFIX,
  type KbFileType,
  type KbImageType,
  type KbSpace,
} from '../constants/knowledge.constants';
import {
  EditRowSchema,
  EntryItemRowSchema,
  EntryRowSchema,
  FeedRowSchema,
  OptionRowSchema,
  SearchHitRowSchema,
  SpaceRowSchema,
  VersionRowSchema,
  type EntrySaveInput,
  type FilesAddInput,
} from '../schemas/knowledge.schema';
import { cleanArticleHtml } from '../utils/clean-html';

const IdRow = z.object({ id: z.uuid() });
const FileRow = z.object({
  storage_key: z.string(),
  file_name: z.string(),
  content_type: z.string(),
});
const ImageRow = z.object({ storage_key: z.string(), content_type: z.string() });

/** Asks storage for a one-time upload, under a random name (never the file's own). */
async function requestUpload(actorId: string, contentType: string, ext: string, maxBytes: number) {
  const key = `${KB_STORAGE_PREFIX}/${randomUUID()}.${ext}`;
  const [row] = await callFn('upload_create', [actorId, key, contentType], IdRow);
  if (!row) throw new Error('upload_create returned no row');
  const target = await storage.createUpload(key, contentType, maxBytes);
  return { uploadId: row.id, ...target };
}

export const knowledgeRepository = {
  async spaces(actorId: string) {
    return { spaces: await callFn('kb_spaces', [actorId], SpaceRowSchema) };
  },
  async entries(actorId: string, space: KbSpace) {
    return { entries: await callFn('kb_list', [actorId, space], EntryItemRowSchema) };
  },
  async feed(actorId: string, which: 'popular' | 'recent') {
    return { items: await callFn('kb_feed', [actorId, which], FeedRowSchema) };
  },
  async entry(actorId: string, id: string) {
    const [entry] = await callFn('kb_get', [actorId, id], EntryRowSchema);
    if (!entry) throw new Error('kb_get returned no row');
    return { entry };
  },
  async editEntry(actorId: string, id: string) {
    const [entry] = await callFn('kb_edit_get', [actorId, id], EditRowSchema);
    if (!entry) throw new Error('kb_edit_get returned no row');
    return { entry };
  },
  async versions(actorId: string, id: string) {
    return { versions: await callFn('kb_versions_list', [actorId, id], VersionRowSchema) };
  },
  async policies(actorId: string) {
    return { options: await callFn('kb_policy_options', [actorId], OptionRowSchema) };
  },
  async owners(actorId: string, space: KbSpace) {
    return { options: await callFn('kb_owner_options', [actorId, space], OptionRowSchema) };
  },
  async search(actorId: string, q: string) {
    return { hits: await callFn('kb_search', [actorId, q, null, 20], SearchHitRowSchema) };
  },
  async suggest(actorId: string, team: KbSpace, text: string) {
    return { hits: await callFn('kb_suggest', [actorId, team, text], SearchHitRowSchema) };
  },
  async save(actorId: string, { values: v, publish }: EntrySaveInput) {
    // Articles are cleaned here, so only safe HTML is ever stored.
    const { html, text } =
      v.kind === 'article'
        ? cleanArticleHtml(v.body)
        : { html: v.body.trim(), text: v.body.trim() };
    const [row] = await callFn(
      'kb_save',
      [
        actorId,
        v.id,
        v.space,
        v.kind,
        v.title,
        html,
        text,
        v.policyId,
        v.ownerId,
        v.audienceAll,
        jsonArg(v.audienceAll ? [] : v.audience),
        Number(v.reviewMonths),
        v.note,
        publish,
      ],
      z.object({ id: z.uuid(), version: z.number().int() }),
    );
    if (!row) throw new Error('kb_save returned no row');
    return row;
  },
  restore: (actorId: string, id: string, version: number) =>
    execFn('kb_restore', [actorId, id, version]),
  discardDraft: (actorId: string, id: string) => execFn('kb_discard_draft', [actorId, id]),
  markReviewed: (actorId: string, id: string) => execFn('kb_mark_reviewed', [actorId, id]),
  remove: (actorId: string, id: string) => execFn('kb_delete', [actorId, id]),
  vote: (actorId: string, id: string, helpful: boolean | null) =>
    execFn('kb_vote', [actorId, id, helpful]),
  requestFileUpload: (actorId: string, contentType: KbFileType) =>
    requestUpload(actorId, contentType, FILE_EXTENSIONS[contentType], FILE_MAX_BYTES),
  requestImageUpload: (actorId: string, contentType: KbImageType) =>
    requestUpload(actorId, contentType, IMAGE_EXTENSIONS[contentType], IMAGE_MAX_BYTES),
  addFiles: (actorId: string, input: FilesAddInput) =>
    execFn('kb_files_add', [
      actorId,
      input.id,
      jsonArg(input.files.map((f) => ({ upload_id: f.uploadId, name: f.name, size: f.size }))),
    ]),
  removeFile: (actorId: string, fileId: string) => execFn('kb_file_remove', [actorId, fileId]),
  claimImage: (actorId: string, space: KbSpace, uploadId: string) =>
    execFn('kb_image_add', [actorId, space, uploadId]),
  async fileUrl(actorId: string, fileId: string): Promise<string | null> {
    const [row] = await callFn('kb_file', [actorId, fileId], FileRow);
    if (!row) return null;
    const inline = row.content_type.startsWith('image/') || row.content_type === 'application/pdf';
    return storage.signedDownloadUrl(row.storage_key, row.file_name, inline);
  },
  async imageUrl(actorId: string, uploadId: string): Promise<string | null> {
    const [row] = await callFn('kb_image', [actorId, uploadId], ImageRow);
    return row ? storage.signedUrl(row.storage_key) : null;
  },
};
