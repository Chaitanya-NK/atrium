import { httpClient } from '@/shared/lib/http-client';
import { EMPLOYEE_ENDPOINTS, type EmployeeListFilters } from '../constants/employees.constants';
import {
  EmployeeDetailSchema,
  EmployeeHistorySchema,
  EmployeeFormOptionsSchema,
  EmployeeListSchema,
} from '../schemas/employees.schema';

export const employeesApi = {
  list: ({ stage, search, departmentId, locationId }: EmployeeListFilters) =>
    httpClient.get(
      EMPLOYEE_ENDPOINTS.list,
      { stage, search, departmentId, locationId },
      EmployeeListSchema,
    ),
  formOptions: () => httpClient.get(EMPLOYEE_ENDPOINTS.formOptions, {}, EmployeeFormOptionsSchema),
  get: (id: string) => httpClient.get(EMPLOYEE_ENDPOINTS.detail(id), {}, EmployeeDetailSchema),
  history: (id: string) =>
    httpClient.get(EMPLOYEE_ENDPOINTS.history(id), {}, EmployeeHistorySchema),
};
