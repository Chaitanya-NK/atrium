import { z } from 'zod';
import { QUERY_MAX, RECENT_KINDS } from '../constants/search.constants';

export const PersonHitSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  title: z.string(),
  department: z.string(),
  location: z.string(),
  team: z.string().nullable(),
  matchedSkill: z.string().nullable(),
  exited: z.boolean(),
  myReport: z.boolean(),
});
export type PersonHit = z.infer<typeof PersonHitSchema>;
export const PeopleSchema = z.object({ people: z.array(PersonHitSchema) });

export const RecentItemSchema = z.object({
  kind: z.enum(RECENT_KINDS),
  ref: z.string(),
  label: z.string().nullable(),
  detail: z.string().nullable(),
  href: z.string().nullable(),
});
export type RecentItem = z.infer<typeof RecentItemSchema>;
export const RecentSchema = z.object({ recent: z.array(RecentItemSchema) });

// ---- What the browser sends ----

export const PeopleQuerySchema = z.object({ q: z.string().trim().min(1).max(QUERY_MAX) });

export const AddRecentSchema = z.object({
  kind: z.enum(RECENT_KINDS),
  ref: z.string().min(1).max(120),
  label: z.string().max(200).nullable(),
  detail: z.string().max(200).nullable(),
  href: z
    .string()
    .max(300)
    .regex(/^\/(?!\/)/)
    .nullable(),
});
export type AddRecentInput = z.infer<typeof AddRecentSchema>;

// ---- What the database returns ----

export const PersonRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    title: z.string(),
    department: z.string(),
    location: z.string(),
    team: z.string().nullable(),
    matched_skill: z.string().nullable(),
    exited: z.boolean(),
    my_report: z.boolean(),
  })
  .transform((r): PersonHit => ({
    id: r.employee_id,
    name: r.name,
    title: r.title,
    department: r.department,
    location: r.location,
    team: r.team,
    matchedSkill: r.matched_skill,
    exited: r.exited,
    myReport: r.my_report,
  }));
export const RecentRowSchema = RecentItemSchema;
