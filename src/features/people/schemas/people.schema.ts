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

export const PersonSummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  title: z.string(),
});
export type PersonSummary = z.infer<typeof PersonSummarySchema>;

export const PersonProfileSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  title: z.string(),
  department: z.string(),
  location: z.string(),
  empCode: z.string(),
  joinDate: z.iso.date(),
  manager: PersonSummarySchema.nullable(),
  reports: z.array(PersonSummarySchema),
});
export type PersonProfile = z.infer<typeof PersonProfileSchema>;

export const ProfileParamsSchema = z.object({ id: z.uuid() });

export const ProfileRowSchema = z.object({
  employee_id: z.uuid(),
  name: z.string(),
  email: z.email(),
  title: z.string(),
  department: z.string(),
  location: z.string(),
  emp_code: z.string(),
  join_date: z.iso.date(),
  manager_id: z.uuid().nullable(),
  manager_name: z.string().nullable(),
  manager_title: z.string().nullable(),
});

export const ReportRowSchema = z.object({
  employee_id: z.uuid(),
  name: z.string(),
  title: z.string(),
});

export const PersonOptionSchema = z.object({ id: z.uuid(), name: z.string(), title: z.string() });
export type PersonOption = z.infer<typeof PersonOptionSchema>;
