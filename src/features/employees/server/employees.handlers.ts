import 'server-only';
import { createHandler } from '@/server/http/handler';
import { EmployeeListQuerySchema } from '../schemas/employees.schema';
import { employeesRepository } from './employees.repository';

export const listEmployeesHandler = createHandler({
  query: EmployeeListQuerySchema,
  run: ({ session, query }) => employeesRepository.list(session.userId, query),
});

export const getFormOptionsHandler = createHandler({
  run: ({ session }) => employeesRepository.formOptions(session.userId),
});
