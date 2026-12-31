'use server';

import { createAction } from '@/server/actions/action';
import { runSurveys } from '@/server/surveys/run-job';
import { ANSWER_RULES, DELETE_RULES, SAVE_RULES, STOP_RULES } from '../constants/surveys.constants';
import { AnswerSchema, IdSchema, SurveyServerSchema } from '../schemas/surveys.schema';
import { surveysRepository } from './surveys.repository';

export const answerSurveyAction = createAction({
  input: AnswerSchema,
  rules: ANSWER_RULES,
  run: ({ session, input }) => surveysRepository.answer(session.userId, input),
});

/** Saves; a survey scheduled to open today opens (and tells people) at once. */
export const saveSurveyAction = createAction({
  input: SurveyServerSchema,
  rules: SAVE_RULES,
  run: async ({ session, input }) => {
    const id = await surveysRepository.save(session.userId, input);
    if (input.schedule) await runSurveys();
    return { id };
  },
});

export const stopSurveyAction = createAction({
  input: IdSchema,
  rules: STOP_RULES,
  run: ({ session, input }) => surveysRepository.stop(session.userId, input.id),
});

export const deleteSurveyAction = createAction({
  input: IdSchema,
  rules: DELETE_RULES,
  run: ({ session, input }) => surveysRepository.remove(session.userId, input.id),
});
