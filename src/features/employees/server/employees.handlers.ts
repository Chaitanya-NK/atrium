import 'server-only';
import { createHandler } from '@/server/http/handler';
import { EmployeeIdParamsSchema, EmployeeListQuerySchema } from '../schemas/employees.schema';
import { employeesRepository } from './employees.repository';

export const listEmployeesHandler = createHandler({
  query: EmployeeListQuerySchema,
  run: ({ session, query }) => employeesRepository.list(session.userId, query),
});

export const getFormOptionsHandler = createHandler({
  run: ({ session }) => employeesRepository.formOptions(session.userId),
});

export const getEmployeeHandler = createHandler({
  params: EmployeeIdParamsSchema,
  run: ({ session, params }) => employeesRepository.get(session.userId, params.id),
});

export const getEmployeeHistoryHandler = createHandler({
  params: EmployeeIdParamsSchema,
  run: ({ session, params }) => employeesRepository.history(session.userId, params.id),
});
