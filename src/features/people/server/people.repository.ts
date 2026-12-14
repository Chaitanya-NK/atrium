import 'server-only';
import { callFn } from '@/server/db/call';
import { PEOPLE_PAGE_SIZE } from '../constants/people.constants';
import {
  DirectoryRowSchema,
  PersonOption,
  PersonOptionSchema,
  ProfileRowSchema,
  ReportRowSchema,
  type DirectoryPage,
  type DirectoryQuery,
  type PersonProfile,
} from '../schemas/people.schema';

export const peopleRepository = {
  async listDirectory(actorId: string, query: DirectoryQuery): Promise<DirectoryPage> {
    const offset = (query.page - 1) * PEOPLE_PAGE_SIZE;
    const rows = await callFn(
      'people_list_directory',
      [actorId, query.search || null, PEOPLE_PAGE_SIZE, offset],
      DirectoryRowSchema,
    );
    return {
      total: rows[0]?.total_count ?? 0,
      people: rows.map((row) => ({
        id: row.employee_id,
        name: row.name,
        email: row.email,
        title: row.title,
        department: row.department,
        location: row.location,
        managerName: row.manager_name,
      })),
    };
  },

  async getProfile(actorId: string, employeeId: string): Promise<PersonProfile | null> {
    const [[row], reports] = await Promise.all([
      callFn('people_get_profile', [actorId, employeeId], ProfileRowSchema),
      callFn('people_list_reports', [actorId, employeeId], ReportRowSchema),
    ]);
    if (!row) return null;

    return {
      id: row.employee_id,
      name: row.name,
      email: row.email,
      title: row.title,
      department: row.department,
      location: row.location,
      empCode: row.emp_code,
      joinDate: row.join_date,
      manager:
        row.manager_id && row.manager_name && row.manager_title
          ? { id: row.manager_id, name: row.manager_name, title: row.manager_title }
          : null,
      reports: reports.map((r) => ({ id: r.employee_id, name: r.name, title: r.title })),
    };
  },

  listOptions(actorId: string): Promise<PersonOption[]> {
    return callFn('people_list_options', [actorId], PersonOptionSchema);
  },
};
