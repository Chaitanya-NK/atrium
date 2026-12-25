import { httpClient } from '@/shared/lib/http-client';
import { ONBOARDING_ENDPOINTS } from '../constants/onboarding.constants';
import { JoinerSchema, PlanSchema, WelcomeSchema } from '../schemas/welcome.schema';
import {
  addDocumentsAction,
  removeDocumentAction,
  requestDocumentUploadAction,
  revealBankAction,
  saveBankAction,
  saveKitAction,
  savePlanAction,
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
  plan: (id: string) => httpClient.get(ONBOARDING_ENDPOINTS.plan(id), {}, PlanSchema),
  savePlan: savePlanAction,
};
