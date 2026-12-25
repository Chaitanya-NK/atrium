'use server';

import { createAction } from '@/server/actions/action';
import {
  DECIDE_RULES,
  REOPEN_RULES,
  SAVE_WEEK_RULES,
  SUBMIT_WEEK_RULES,
} from '../constants/timesheets.constants';
import {
  DecideTimesheetSchema,
  ReopenTimesheetSchema,
  SaveWeekSchema,
  SubmitWeekSchema,
} from '../schemas/timesheets.schema';
import { timesheetsRepository } from './timesheets.repository';

export const saveWeekAction = createAction({
  input: SaveWeekSchema,
  rules: SAVE_WEEK_RULES,
  run: ({ session, input }) => timesheetsRepository.save(session.userId, input),
});

export const submitWeekAction = createAction({
  input: SubmitWeekSchema,
  rules: SUBMIT_WEEK_RULES,
  run: ({ session, input }) => timesheetsRepository.submit(session.userId, input),
});

export const decideTimesheetAction = createAction({
  input: DecideTimesheetSchema,
  rules: DECIDE_RULES,
  run: ({ session, input }) => timesheetsRepository.decide(session.userId, input),
});

export const reopenTimesheetAction = createAction({
  input: ReopenTimesheetSchema,
  rules: REOPEN_RULES,
  run: ({ session, input }) => timesheetsRepository.reopen(session.userId, input),
});
