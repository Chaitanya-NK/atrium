import { httpClient } from '@/shared/lib/http-client';
import { ONBOARDING_ENDPOINTS } from '../constants/onboarding.constants';
import { JoinerSchema, WelcomeSchema } from '../schemas/welcome.schema';
import {
  addDocumentsAction,
  removeDocumentAction,
  requestDocumentUploadAction,
  revealBankAction,
  saveBankAction,
  saveKitAction,
  savePersonalAction,
} from '../server/welcome.actions';

export const welcomeApi = {
  welcome: () => httpClient.get(ONBOARDING_ENDPOINTS.welcome, {}, WelcomeSchema),
  joiner: (id: string) => httpClient.get(ONBOARDING_ENDPOINTS.joiner(id), {}, JoinerSchema),
  savePersonal: savePersonalAction,
  saveBank: saveBankAction,
  requestUpload: requestDocumentUploadAction,
  addDocuments: addDocumentsAction,
  removeDocument: removeDocumentAction,
  saveKit: saveKitAction,
  revealBank: revealBankAction,
};
