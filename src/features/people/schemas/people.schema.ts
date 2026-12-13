import { z } from 'zod';
import { PEOPLE_SEARCH_MAX_LENGTH } from '../constants/people.constants';

/** One person as the app sees them (camelCase, safe to send to the browser). */
export const PersonSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  title: z.string(),
  department: z.string(),
  location: z.string(),
  managerName: z.string().nullable(),
});
export type Person = z.infer<typeof PersonSchema>;

export const DirectoryPageSchema = z.object({
  people: z.array(PersonSchema),
  total: z.number().int(),
});
export type DirectoryPage = z.infer<typeof DirectoryPageSchema>;

/** Query string for GET /api/v1/people. Everything in a URL arrives as text, hence coerce. */
export const DirectoryQuerySchema = z.object({
  search: z.string().trim().max(PEOPLE_SEARCH_MAX_LENGTH).optional(),
  page: z.coerce.number().int().min(1).default(1),
});
export type DirectoryQuery = z.infer<typeof DirectoryQuerySchema>;

/** One row from people_list_directory (snake_case, as Postgres returns it). */
export const DirectoryRowSchema = z.object({
  employee_id: z.uuid(),
  name: z.string(),
  email: z.email(),
  title: z.string(),
  department: z.string(),
  location: z.string(),
  manager_name: z.string().nullable(),
  total_count: z.coerce.number().int(),
});
