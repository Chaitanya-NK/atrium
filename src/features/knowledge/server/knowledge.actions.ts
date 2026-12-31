'use server';

import { createAction } from '@/server/actions/action';
import { ENTRY_RULES, FILE_RULES, SAVE_RULES } from '../constants/knowledge.constants';
import {
  EntryServerSchema,
  FileUploadSchema,
  FilesAddSchema,
  IdSchema,
  ImageClaimSchema,
  ImageUploadSchema,
  RestoreSchema,
  VoteSchema,
} from '../schemas/knowledge.schema';
import { knowledgeRepository } from './knowledge.repository';

export const saveEntryAction = createAction({
  input: EntryServerSchema,
  rules: SAVE_RULES,
  run: ({ session, input }) => knowledgeRepository.save(session.userId, input),
});

export const restoreVersionAction = createAction({
  input: RestoreSchema,
  rules: ENTRY_RULES,
  run: ({ session, input }) => knowledgeRepository.restore(session.userId, input.id, input.version),
});

export const discardDraftAction = createAction({
  input: IdSchema,
  rules: ENTRY_RULES,
  run: ({ session, input }) => knowledgeRepository.discardDraft(session.userId, input.id),
});

export const markReviewedAction = createAction({
  input: IdSchema,
  rules: ENTRY_RULES,
  run: ({ session, input }) => knowledgeRepository.markReviewed(session.userId, input.id),
});

export const deleteEntryAction = createAction({
  input: IdSchema,
  rules: ENTRY_RULES,
  run: ({ session, input }) => knowledgeRepository.remove(session.userId, input.id),
});

export const voteAction = createAction({
  input: VoteSchema,
  rules: ENTRY_RULES,
  run: ({ session, input }) => knowledgeRepository.vote(session.userId, input.id, input.helpful),
});

export const requestFileUploadAction = createAction({
  input: FileUploadSchema,
  rules: FILE_RULES,
  run: ({ session, input }) =>
    knowledgeRepository.requestFileUpload(session.userId, input.contentType),
});

export const addFilesAction = createAction({
  input: FilesAddSchema,
  rules: FILE_RULES,
  run: ({ session, input }) => knowledgeRepository.addFiles(session.userId, input),
});

export const removeFileAction = createAction({
  input: IdSchema,
  rules: FILE_RULES,
  run: ({ session, input }) => knowledgeRepository.removeFile(session.userId, input.id),
});

export const requestImageUploadAction = createAction({
  input: ImageUploadSchema,
  rules: FILE_RULES,
  run: ({ session, input }) =>
    knowledgeRepository.requestImageUpload(session.userId, input.contentType),
});

export const claimImageAction = createAction({
  input: ImageClaimSchema,
  rules: FILE_RULES,
  run: ({ session, input }) =>
    knowledgeRepository.claimImage(session.userId, input.space, input.uploadId),
});
