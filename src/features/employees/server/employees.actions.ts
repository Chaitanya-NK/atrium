'use server';

import { createAction } from '@/server/actions/action';
import {
  CANCEL_OFFBOARDING_RULES,
  CREATE_EMPLOYEE_RULES,
  OFFBOARD_RULES,
  SEND_INVITE_RULES,
  UPDATE_JOB_RULES,
} from '../constants/employees.constants';
import {
  CancelOffboardingSchema,
  createEmployeeSchema,
  offboardSchema,
  SendInviteSchema,
  updateJobSchema,
} from '../schemas/employees.schema';
import { employeesRepository } from './employees.repository';

// The browser shows translated messages; here only the rules matter.
const JOB_CODES = {
  titleRequired: 'titleRequired',
  titleTooLong: 'titleTooLong',
  departmentRequired: 'departmentRequired',
  locationRequired: 'locationRequired',
  joinDateRequired: 'joinDateRequired',
  empCodeRequired: 'empCodeRequired',
  empCodeInvalid: 'empCodeInvalid',
};

const serverSchema = createEmployeeSchema({
  ...JOB_CODES,
  nameRequired: 'nameRequired',
  nameTooLong: 'nameTooLong',
  emailInvalid: 'emailInvalid',
});

export const createEmployeeAction = createAction({
  input: serverSchema,
  rules: CREATE_EMPLOYEE_RULES,
  run: ({ session, input }) => employeesRepository.create(session.userId, input),
});

export const sendInviteAction = createAction({
  input: SendInviteSchema,
  rules: SEND_INVITE_RULES,
  run: ({ session, input }) => employeesRepository.sendInvite(session.userId, input.employeeId),
});

export const updateJobAction = createAction({
  input: updateJobSchema({ ...JOB_CODES, birthDateInvalid: 'birthDateInvalid' }),
  rules: UPDATE_JOB_RULES,
  run: ({ session, input }) => employeesRepository.updateJob(session.userId, input),
});

export const offboardAction = createAction({
  input: offboardSchema({ lastDayRequired: 'lastDayRequired', noteTooLong: 'noteTooLong' }),
  rules: OFFBOARD_RULES,
  run: ({ session, input }) => employeesRepository.offboard(session.userId, input),
});

export const cancelOffboardingAction = createAction({
  input: CancelOffboardingSchema,
  rules: CANCEL_OFFBOARDING_RULES,
  run: ({ session, input }) =>
    employeesRepository.cancelOffboarding(session.userId, input.employeeId),
});
