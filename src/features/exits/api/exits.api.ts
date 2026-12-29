import { httpClient } from '@/shared/lib/http-client';
import { EXITS_ENDPOINTS } from '../constants/exits.constants';
import { MineSchema, PersonExitSchema, TemplatesPageSchema } from '../schemas/exits.schema';
import {
  HrInterviewSchema,
  InsightsSchema,
  MyInterviewPageSchema,
} from '../schemas/interviews.schema';
import {
  approveLetterAction,
  saveContactAction,
  saveInterviewAction,
  saveLetterAction,
  saveNotesAction,
  saveSettingsAction,
  saveTemplateAction,
} from '../server/exits.actions';

export const exitsApi = {
  person: (employeeId: string) =>
    httpClient.get(EXITS_ENDPOINTS.person(employeeId), {}, PersonExitSchema),
  templates: () => httpClient.get(EXITS_ENDPOINTS.templates, {}, TemplatesPageSchema),
  mine: () => httpClient.get(EXITS_ENDPOINTS.mine, {}, MineSchema),
  saveLetter: saveLetterAction,
  approve: approveLetterAction,
  saveContact: saveContactAction,
  saveTemplate: saveTemplateAction,
  saveSettings: saveSettingsAction,
  interviewMine: () => httpClient.get(EXITS_ENDPOINTS.interviewMine, {}, MyInterviewPageSchema),
  interviewFor: (employeeId: string) =>
    httpClient.get(EXITS_ENDPOINTS.interviewFor(employeeId), {}, HrInterviewSchema),
  insights: (asCeo: boolean) =>
    httpClient.get(EXITS_ENDPOINTS.insights, { view: asCeo ? 'ceo' : undefined }, InsightsSchema),
  saveInterview: saveInterviewAction,
  saveNotes: saveNotesAction,
};
