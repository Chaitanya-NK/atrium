'use server';

import { createAction } from '@/server/actions/action';
import { LEAVE_APPLY_RULES } from '../constants/leave.constants';
import { createApplyLeaveSchema } from '../schemas/leave.schema';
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
