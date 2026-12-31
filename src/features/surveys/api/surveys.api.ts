import { httpClient } from '@/shared/lib/http-client';
import { SURVEYS_ENDPOINTS } from '../constants/surveys.constants';
import {
  ExportSchema,
  ManageListSchema,
  MineListSchema,
  QuestionsSchema,
  ResultsSchema,
  RoundsSchema,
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
  rounds: (surveyId: string) =>
    httpClient.get(SURVEYS_ENDPOINTS.rounds(surveyId), {}, RoundsSchema),
  results: (roundId: string) =>
    httpClient.get(SURVEYS_ENDPOINTS.results(roundId), {}, ResultsSchema),
  exportRows: (roundId: string) =>
    httpClient.get(SURVEYS_ENDPOINTS.export(roundId), {}, ExportSchema),
  answer: answerSurveyAction,
  save: saveSurveyAction,
  stop: stopSurveyAction,
  remove: deleteSurveyAction,
};
