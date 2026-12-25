import { httpClient } from '@/shared/lib/http-client';
import { ONBOARDING_ENDPOINTS } from '../constants/onboarding.constants';
import {
  BoardSchema,
  ChecklistSchema,
  MyTasksSchema,
  TemplatesSchema,
  ViewerSchema,
} from '../schemas/onboarding.schema';
import {
  addTaskAction,
  removeTaskAction,
  removeTemplateTaskAction,
  saveTemplateTaskAction,
  setBuddyAction,
  setTaskDoneAction,
} from '../server/onboarding.actions';

export const onboardingApi = {
  viewer: () => httpClient.get(ONBOARDING_ENDPOINTS.viewer, {}, ViewerSchema),
  board: () => httpClient.get(ONBOARDING_ENDPOINTS.board, {}, BoardSchema),
  mine: () => httpClient.get(ONBOARDING_ENDPOINTS.mine, {}, MyTasksSchema),
  checklist: (id: string) =>
    httpClient.get(ONBOARDING_ENDPOINTS.checklist(id), {}, ChecklistSchema),
  templates: () => httpClient.get(ONBOARDING_ENDPOINTS.templates, {}, TemplatesSchema),
  setDone: setTaskDoneAction,
  addTask: addTaskAction,
  removeTask: removeTaskAction,
  setBuddy: setBuddyAction,
  saveTemplateTask: saveTemplateTaskAction,
  removeTemplateTask: removeTemplateTaskAction,
};
