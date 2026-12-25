'use server';

import { createAction } from '@/server/actions/action';
import {
  ADD_TASK_RULES,
  REMOVE_TASK_RULES,
  SET_BUDDY_RULES,
  SET_DONE_RULES,
  TEMPLATE_REMOVE_RULES,
  TEMPLATE_SAVE_RULES,
} from '../constants/onboarding.constants';
import {
  addTaskFormSchema,
  RemoveTaskSchema,
  SetBuddySchema,
  SetDoneSchema,
  TemplateRemoveSchema,
  templateTaskFormSchema,
} from '../schemas/onboarding.schema';
import { onboardingRepository } from './onboarding.repository';

// The browser shows translated messages; here only the rules matter.
const textMessages = {
  titleRequired: 'titleRequired',
  titleTooLong: 'titleTooLong',
  hintTooLong: 'hintTooLong',
};

export const setTaskDoneAction = createAction({
  input: SetDoneSchema,
  rules: SET_DONE_RULES,
  run: ({ session, input }) => onboardingRepository.setDone(session.userId, input),
});

export const addTaskAction = createAction({
  input: addTaskFormSchema({ ...textMessages, dateRequired: 'dateRequired' }),
  rules: ADD_TASK_RULES,
  run: ({ session, input }) => onboardingRepository.addTask(session.userId, input),
});

export const removeTaskAction = createAction({
  input: RemoveTaskSchema,
  rules: REMOVE_TASK_RULES,
  run: ({ session, input }) => onboardingRepository.removeTask(session.userId, input),
});

export const setBuddyAction = createAction({
  input: SetBuddySchema,
  rules: SET_BUDDY_RULES,
  run: ({ session, input }) => onboardingRepository.setBuddy(session.userId, input),
});

export const saveTemplateTaskAction = createAction({
  input: templateTaskFormSchema({ ...textMessages, dueOutOfRange: 'dueOutOfRange' }),
  rules: TEMPLATE_SAVE_RULES,
  run: ({ session, input }) => onboardingRepository.saveTemplateTask(session.userId, input),
});

export const removeTemplateTaskAction = createAction({
  input: TemplateRemoveSchema,
  rules: TEMPLATE_REMOVE_RULES,
  run: ({ session, input }) => onboardingRepository.removeTemplateTask(session.userId, input),
});
