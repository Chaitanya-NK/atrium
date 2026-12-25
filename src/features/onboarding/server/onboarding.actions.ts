'use server';

import { after } from 'next/server';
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
import { emailBuddy, emailManagerReady } from './onboarding-email';
import { onboardingRepository } from './onboarding.repository';
import { welcomeRepository } from './welcome.repository';

// The browser shows translated messages; here only the rules matter.
const textMessages = {
  titleRequired: 'titleRequired',
  titleTooLong: 'titleTooLong',
  hintTooLong: 'hintTooLong',
};

export const setTaskDoneAction = createAction({
  input: SetDoneSchema,
  rules: SET_DONE_RULES,
  run: async ({ session, input }) => {
    const { onboardingId } = await onboardingRepository.setDone(session.userId, input);
    if (input.done) after(() => tellManagerIfReady(session.userId, onboardingId));
  },
});

/** Once the joiner has done every to-do before day 1, their manager hears about it, once. */
async function tellManagerIfReady(actorId: string, onboardingId: string): Promise<void> {
  const ready = await welcomeRepository.claimReadyEmail(actorId, onboardingId);
  if (ready) await emailManagerReady(ready);
}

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
  run: async ({ session, input }) => {
    await onboardingRepository.setBuddy(session.userId, input);
    if (input.buddyId) {
      after(async () => {
        const row = await welcomeRepository.buddyEmail(session.userId, input.onboardingId);
        if (row) await emailBuddy(row);
      });
    }
  },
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
