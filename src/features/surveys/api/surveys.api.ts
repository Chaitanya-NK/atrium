import { httpClient } from '@/shared/lib/http-client';
import { SURVEYS_ENDPOINTS } from '../constants/surveys.constants';
import {
  ManageListSchema,
  MineListSchema,
  QuestionsSchema,
  SurveyGetSchema,
  TemplatesSchema,
} from '../schemas/surveys.schema';
import {
  answerSurveyAction,
  deleteSurveyAction,
  saveSurveyAction,
  stopSurveyAction,
} from '../server/surveys.actions';

export const surveysApi = {
  mine: () => httpClient.get(SURVEYS_ENDPOINTS.mine, {}, MineListSchema),
  questions: (roundId: string) =>
    httpClient.get(SURVEYS_ENDPOINTS.questions(roundId), {}, QuestionsSchema),
  manage: () => httpClient.get(SURVEYS_ENDPOINTS.manage, {}, ManageListSchema),
  templates: () => httpClient.get(SURVEYS_ENDPOINTS.templates, {}, TemplatesSchema),
  get: (id: string) => httpClient.get(SURVEYS_ENDPOINTS.survey(id), {}, SurveyGetSchema),
  answer: answerSurveyAction,
  save: saveSurveyAction,
  stop: stopSurveyAction,
  remove: deleteSurveyAction,
};
