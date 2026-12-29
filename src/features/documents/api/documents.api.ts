import { httpClient } from '@/shared/lib/http-client';
import { DOCUMENTS_ENDPOINTS } from '../constants/documents.constants';
import { DocumentsPageSchema, RequiredTypesSchema } from '../schemas/documents.schema';
import {
  addDocumentAction,
  remindMissingAction,
  removeDocumentAction,
  removeRequiredTypeAction,
  requestDocumentUploadAction,
  saveRequiredTypeAction,
  updateDocumentAction,
} from '../server/documents.actions';

export const documentsApi = {
  mine: () => httpClient.get(DOCUMENTS_ENDPOINTS.mine, {}, DocumentsPageSchema),
  person: (employeeId: string) =>
    httpClient.get(DOCUMENTS_ENDPOINTS.person(employeeId), {}, DocumentsPageSchema),
  types: () => httpClient.get(DOCUMENTS_ENDPOINTS.types, {}, RequiredTypesSchema),
  requestUpload: requestDocumentUploadAction,
  add: addDocumentAction,
  update: updateDocumentAction,
  remove: removeDocumentAction,
  saveRequiredType: saveRequiredTypeAction,
  removeRequiredType: removeRequiredTypeAction,
  remind: remindMissingAction,
};
