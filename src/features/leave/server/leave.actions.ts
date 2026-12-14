'use server';

import { createAction } from '@/server/actions/action';
import { LEAVE_APPLY_RULES, LEAVE_DECIDE_RULES } from '../constants/leave.constants';
import { createApplyLeaveSchema, DecideLeaveSchema } from '../schemas/leave.schema';
import { leaveRepository } from './leave.repository';

const serverSchema = createApplyLeaveSchema({
  typeRequired: 'typeRequired',
  datesRequired: 'datesRequired',
  endBeforeStart: 'endBeforeStart',
  reasonTooShort: 'reasonTooShort',
  reasonTooLong: 'reasonTooLong',
});

export const applyLeaveAction = createAction({
  input: serverSchema,
  rules: LEAVE_APPLY_RULES,
  run: ({ session, input }) => leaveRepository.apply(session.userId, input),
});

export const decideLeaveAction = createAction({
  input: DecideLeaveSchema,
  rules: LEAVE_DECIDE_RULES,
  run: ({ session, input }) => leaveRepository.decide(session.userId, input),
});
