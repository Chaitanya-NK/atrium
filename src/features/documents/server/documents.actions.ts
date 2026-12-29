'use server';

import { after } from 'next/server';
import { createAction } from '@/server/actions/action';
import {
  ADD_RULES,
  REMIND_RULES,
  REMOVE_RULES,
  REQUIRED_REMOVE_RULES,
  REQUIRED_SAVE_RULES,
  UPDATE_RULES,
  UPLOAD_RULES,
} from '../constants/documents.constants';
import {
  addDocumentSchema,
  RemindSchema,
  RemoveDocumentSchema,
  RemoveRequiredTypeSchema,
  RequestUploadSchema,
  requiredTypeFormSchema,
  updateDocumentSchema,
} from '../schemas/documents.schema';
import { documentsRepository } from './documents.repository';
import { emailMissingDocuments } from './documents-email';

// The browser shows translated messages; here only the rules matter.
const messages = { titleRequired: 'titleRequired', titleTooLong: 'titleTooLong' };

export const requestDocumentUploadAction = createAction({
  input: RequestUploadSchema,
  rules: UPLOAD_RULES,
  run: ({ session, input }) => documentsRepository.requestUpload(session.userId, input.contentType),
});

export const addDocumentAction = createAction({
  input: addDocumentSchema(messages),
  rules: ADD_RULES,
  run: ({ session, input }) => documentsRepository.add(session.userId, input),
});

export const updateDocumentAction = createAction({
  input: updateDocumentSchema(messages),
  rules: UPDATE_RULES,
  run: ({ session, input }) => documentsRepository.update(session.userId, input),
});

export const removeDocumentAction = createAction({
  input: RemoveDocumentSchema,
  rules: REMOVE_RULES,
  run: ({ session, input }) => documentsRepository.remove(session.userId, input),
});

export const saveRequiredTypeAction = createAction({
  input: requiredTypeFormSchema(messages),
  rules: REQUIRED_SAVE_RULES,
  run: ({ session, input }) => documentsRepository.saveRequiredType(session.userId, input),
});

export const removeRequiredTypeAction = createAction({
  input: RemoveRequiredTypeSchema,
  rules: REQUIRED_REMOVE_RULES,
  run: ({ session, input }) => documentsRepository.removeRequiredType(session.userId, input),
});

/** HR reminds someone what's missing; the email goes after the answer. Once a day a person. */
export const remindMissingAction = createAction({
  input: RemindSchema,
  rules: REMIND_RULES,
  run: async ({ session, input }) => {
    const row = await documentsRepository.claimReminder(session.userId, input.employeeId);
    if (row) after(() => emailMissingDocuments(row));
  },
});
