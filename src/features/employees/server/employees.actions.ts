'use server';

import { createAction } from '@/server/actions/action';
import { CREATE_EMPLOYEE_RULES, SEND_INVITE_RULES } from '../constants/employees.constants';
import { createEmployeeSchema, SendInviteSchema } from '../schemas/employees.schema';
import { employeesRepository } from './employees.repository';

// The browser shows translated messages; here only the rules matter.
const serverSchema = createEmployeeSchema({
  nameRequired: 'nameRequired',
  nameTooLong: 'nameTooLong',
  emailInvalid: 'emailInvalid',
  titleRequired: 'titleRequired',
  titleTooLong: 'titleTooLong',
  departmentRequired: 'departmentRequired',
  locationRequired: 'locationRequired',
  joinDateRequired: 'joinDateRequired',
  empCodeRequired: 'empCodeRequired',
  empCodeInvalid: 'empCodeInvalid',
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
