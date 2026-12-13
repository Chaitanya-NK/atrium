import 'server-only';
import { callFn } from '@/server/db/call';
import { PEOPLE_PAGE_SIZE } from '../constants/people.constants';
import {
  DirectoryRowSchema,
  type DirectoryPage,
  type DirectoryQuery,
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
};
