'use server';

import { createAction } from '@/server/actions/action';
import {
  CANCEL_FIX_RULES,
  CLOCK_RULES,
  DECIDE_FIX_RULES,
  REQUEST_FIX_RULES,
} from '../constants/attendance.constants';
import {
  CancelFixSchema,
  ClockInSchema,
  ClockOutSchema,
  DecideFixSchema,
  fixRequestSchema,
} from '../schemas/attendance.schema';
import { attendanceRepository } from './attendance.repository';

export const clockInAction = createAction({
  input: ClockInSchema,
  rules: CLOCK_RULES,
  run: ({ session, input }) => attendanceRepository.clockIn(session.userId, input),
});

export const clockOutAction = createAction({
  input: ClockOutSchema,
  rules: CLOCK_RULES,
  run: ({ session }) => attendanceRepository.clockOut(session.userId),
});

// The browser shows translated messages; here only the rules matter.
export const requestFixAction = createAction({
  input: fixRequestSchema({
    dayRequired: 'dayRequired',
    timeRequired: 'timeRequired',
    outAfterIn: 'outAfterIn',
    reasonRequired: 'reasonRequired',
    reasonTooLong: 'reasonTooLong',
  }),
  rules: REQUEST_FIX_RULES,
  run: ({ session, input }) => attendanceRepository.requestFix(session.userId, input),
});

export const cancelFixAction = createAction({
  input: CancelFixSchema,
  rules: CANCEL_FIX_RULES,
  run: ({ session, input }) => attendanceRepository.cancelFix(session.userId, input.fixId),
});

export const decideFixAction = createAction({
  input: DecideFixSchema,
  rules: DECIDE_FIX_RULES,
  run: ({ session, input }) => attendanceRepository.decideFix(session.userId, input),
});
