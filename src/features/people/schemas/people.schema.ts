import { z } from 'zod';
import {
  LINK_HOSTS,
  PEOPLE_SEARCH_MAX_LENGTH,
  PHONE_PATTERN,
  PROFILE_LIMITS,
} from '../constants/people.constants';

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

// ---- My profile (edit) ----

const escapeDots = (host: string) => host.replaceAll('.', '\\.');
const hostPattern = (hosts: readonly string[]) =>
  new RegExp(`^(www\\.)?(${hosts.map(escapeDots).join('|')})$`);

/** '' (empty = remove) or an https link, optionally limited to certain hosts. */
const linkField = (hosts?: readonly string[]) =>
  z.union([
    z.literal(''),
    z
      .url({ protocol: /^https$/, ...(hosts ? { hostname: hostPattern(hosts) } : {}) })
      .max(PROFILE_LIMITS.url),
  ]);

export const EditProfileSchema = z.object({
  phone: z.union([z.literal(''), z.string().trim().regex(PHONE_PATTERN)]),
  sharePhone: z.boolean(),
  pronouns: z.string().trim().max(PROFILE_LIMITS.pronouns),
  bio: z.string().trim().max(PROFILE_LIMITS.bio),
  linkedin: linkField(LINK_HOSTS.linkedin),
  github: linkField(LINK_HOSTS.github),
  x: linkField(LINK_HOSTS.x),
  website: linkField(),
});
export type EditProfileInput = z.infer<typeof EditProfileSchema>;

export const MyProfileSchema = z.object({
  employeeId: z.uuid(),
  name: z.string(),
  email: z.string(),
  title: z.string(),
  form: EditProfileSchema,
});
export type MyProfile = z.infer<typeof MyProfileSchema>;

const ProfileLinksSchema = z.object({
  linkedin: z.string().nullable(),
  github: z.string().nullable(),
  x: z.string().nullable(),
  website: z.string().nullable(),
});

export const ProfileAboutSchema = z.object({
  isMe: z.boolean(),
  phone: z.string().nullable(),
  pronouns: z.string().nullable(),
  bio: z.string().nullable(),
  links: ProfileLinksSchema,
});
export type ProfileAbout = z.infer<typeof ProfileAboutSchema>;

// ---- DB rows ----

export const MyProfileRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    email: z.string(),
    title: z.string(),
    phone: z.string().nullable(),
    share_phone: z.boolean(),
    pronouns: z.string().nullable(),
    bio: z.string().nullable(),
    linkedin_url: z.string().nullable(),
    github_url: z.string().nullable(),
    x_url: z.string().nullable(),
    website_url: z.string().nullable(),
  })
  .transform((r) => ({
    employeeId: r.employee_id,
    name: r.name,
    email: r.email,
    title: r.title,
    // The form works with strings: missing values become ''.
    form: {
      phone: r.phone ?? '',
      sharePhone: r.share_phone,
      pronouns: r.pronouns ?? '',
      bio: r.bio ?? '',
      linkedin: r.linkedin_url ?? '',
      github: r.github_url ?? '',
      x: r.x_url ?? '',
      website: r.website_url ?? '',
    },
  }));

export const ProfileAboutRowSchema = z
  .object({
    is_me: z.boolean(),
    phone: z.string().nullable(),
    pronouns: z.string().nullable(),
    bio: z.string().nullable(),
    linkedin_url: z.string().nullable(),
    github_url: z.string().nullable(),
    x_url: z.string().nullable(),
    website_url: z.string().nullable(),
  })
  .transform((r) => ({
    isMe: r.is_me,
    phone: r.phone,
    pronouns: r.pronouns,
    bio: r.bio,
    links: { linkedin: r.linkedin_url, github: r.github_url, x: r.x_url, website: r.website_url },
  }));

export const EmployeeIdParamsSchema = z.object({ id: z.uuid() });
