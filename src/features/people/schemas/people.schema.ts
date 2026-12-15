import { z } from 'zod';
import {
  LINK_HOSTS,
  PEOPLE_SEARCH_MAX_LENGTH,
  PHONE_PATTERN,
  PROFILE_LIMITS,
  SKILL_LEVELS,
} from '../constants/people.constants';
import { ChatApp, ProfileHistoryAction, ProfileSection } from '../enums/profile.enums';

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

export const EmployeeIdParamsSchema = z.object({ id: z.uuid() });

// ---- Field helpers ----

const escapeDots = (host: string) => host.replaceAll('.', '\\.');
const hostPattern = (hosts: readonly string[]) =>
  new RegExp(`^(www\\.)?(${hosts.map(escapeDots).join('|')})$`);

/** Free text up to `max` characters; '' means "remove". */
const text = (max: number) => z.string().trim().max(max);

/** '' (remove) or an https link, optionally limited to some hosts. */
const link = (hosts?: readonly string[]) =>
  z.union([
    z.literal(''),
    z
      .url({ protocol: /^https$/, ...(hosts ? { hostname: hostPattern(hosts) } : {}) })
      .max(PROFILE_LIMITS.url),
  ]);

// ---- One schema per profile card (what the forms edit and the action receives) ----

export const IntroSchema = z.object({
  preferredName: text(PROFILE_LIMITS.preferredName),
  pronouns: text(PROFILE_LIMITS.pronouns),
  bio: text(PROFILE_LIMITS.bio),
});

export const ContactSchema = z
  .object({
    phone: z.union([z.literal(''), z.string().trim().regex(PHONE_PATTERN)]),
    sharePhone: z.boolean(),
    chatApp: z.union([z.literal(''), z.enum(ChatApp)]),
    chatHandle: text(PROFILE_LIMITS.chatHandle),
    meetingUrl: link(),
    homeCity: text(PROFILE_LIMITS.homeCity),
    desk: text(PROFILE_LIMITS.desk),
  })
  .refine((v) => (v.chatApp === '') === (v.chatHandle === ''), { path: ['chatHandle'] });

export const LinksSchema = z.object({
  linkedinUrl: link(LINK_HOSTS.linkedin),
  githubUrl: link(LINK_HOSTS.github),
  xUrl: link(LINK_HOSTS.x),
  websiteUrl: link(),
});

export const AboutSchema = z.object({ aboutMd: text(PROFILE_LIMITS.aboutMd) });
export const ResponsibilitiesSchema = z.object({
  responsibilitiesMd: text(PROFILE_LIMITS.responsibilitiesMd),
});
export const ProjectsSchema = z.object({ projectsMd: text(PROFILE_LIMITS.projectsMd) });

export type IntroInput = z.infer<typeof IntroSchema>;
export type ContactInput = z.infer<typeof ContactSchema>;
export type LinksInput = z.infer<typeof LinksSchema>;

/** Any one card's save: `section` decides which fields `data` may contain. */
export const SectionInputSchema = z.discriminatedUnion('section', [
  z.object({ section: z.literal(ProfileSection.Intro), data: IntroSchema }),
  z.object({ section: z.literal(ProfileSection.Contact), data: ContactSchema }),
  z.object({ section: z.literal(ProfileSection.Links), data: LinksSchema }),
  z.object({ section: z.literal(ProfileSection.About), data: AboutSchema }),
  z.object({ section: z.literal(ProfileSection.Responsibilities), data: ResponsibilitiesSchema }),
  z.object({ section: z.literal(ProfileSection.Projects), data: ProjectsSchema }),
]);
export type SectionInput = z.infer<typeof SectionInputSchema>;

const SkillLevelSchema = z.union(SKILL_LEVELS.map((n) => z.literal(n)));

export const SkillSchema = z.object({
  name: z.string().trim().min(1).max(PROFILE_LIMITS.skillName),
  level: SkillLevelSchema,
});
export type Skill = z.infer<typeof SkillSchema>;

export const SetSkillsSchema = z.object({
  skills: z
    .array(SkillSchema)
    .max(PROFILE_LIMITS.skills)
    .refine((list) => new Set(list.map((s) => s.name.toLowerCase())).size === list.length, {
      message: 'duplicate_skill',
    }),
});
export type SetSkillsInput = z.infer<typeof SetSkillsSchema>;

export const SkillSearchQuerySchema = z.object({
  q: z.string().max(PROFILE_LIMITS.skillName).optional(),
});

// ---- What the profile page reads ----

export const MyProfileSchema = z.object({
  employeeId: z.uuid(),
  name: z.string(),
  email: z.string(),
  title: z.string(),
});
export type MyProfile = z.infer<typeof MyProfileSchema>;

export const ProfileDetailsSchema = z.object({
  isMe: z.boolean(),
  preferredName: z.string().nullable(),
  pronouns: z.string().nullable(),
  bio: z.string().nullable(),
  phone: z.string().nullable(),
  /** Only known for your own profile. */
  sharePhone: z.boolean().nullable(),
  chatApp: z.enum(ChatApp).nullable(),
  chatHandle: z.string().nullable(),
  meetingUrl: z.string().nullable(),
  homeCity: z.string().nullable(),
  desk: z.string().nullable(),
  officeTimeZone: z.string(),
  links: z.object({
    linkedin: z.string().nullable(),
    github: z.string().nullable(),
    x: z.string().nullable(),
    website: z.string().nullable(),
  }),
  aboutMd: z.string().nullable(),
  responsibilitiesMd: z.string().nullable(),
  projectsMd: z.string().nullable(),
  skills: z.array(SkillSchema),
  updatedAt: z.iso.datetime().nullable(),
});
export type ProfileDetails = z.infer<typeof ProfileDetailsSchema>;

export const HistoryEntrySchema = z.object({
  id: z.string(),
  action: z.enum(ProfileHistoryAction),
  section: z.enum(ProfileSection).nullable(),
  fields: z.array(z.string()),
  added: z.array(z.string()),
  removed: z.array(z.string()),
  actorName: z.string().nullable(),
  createdAt: z.iso.datetime(),
});
export type HistoryEntry = z.infer<typeof HistoryEntrySchema>;

export const SkillOptionSchema = z.object({ name: z.string(), holders: z.number().int() });
export type SkillOption = z.infer<typeof SkillOptionSchema>;

// ---- DB rows ----

export const MyProfileRowSchema = z
  .object({ employee_id: z.uuid(), name: z.string(), email: z.string(), title: z.string() })
  .transform((r) => ({ employeeId: r.employee_id, name: r.name, email: r.email, title: r.title }));

export const ProfileDetailsRowSchema = z
  .object({
    is_me: z.boolean(),
    preferred_name: z.string().nullable(),
    pronouns: z.string().nullable(),
    bio: z.string().nullable(),
    phone: z.string().nullable(),
    share_phone: z.boolean().nullable(),
    chat_app: z.enum(ChatApp).nullable(),
    chat_handle: z.string().nullable(),
    meeting_url: z.string().nullable(),
    home_city: z.string().nullable(),
    desk: z.string().nullable(),
    office_time_zone: z.string(),
    linkedin_url: z.string().nullable(),
    github_url: z.string().nullable(),
    x_url: z.string().nullable(),
    website_url: z.string().nullable(),
    about_md: z.string().nullable(),
    responsibilities_md: z.string().nullable(),
    projects_md: z.string().nullable(),
    skills: z.array(SkillSchema),
    updated_at: z.iso.datetime().nullable(),
  })
  .transform((r) => ({
    isMe: r.is_me,
    preferredName: r.preferred_name,
    pronouns: r.pronouns,
    bio: r.bio,
    phone: r.phone,
    sharePhone: r.share_phone,
    chatApp: r.chat_app,
    chatHandle: r.chat_handle,
    meetingUrl: r.meeting_url,
    homeCity: r.home_city,
    desk: r.desk,
    officeTimeZone: r.office_time_zone,
    links: { linkedin: r.linkedin_url, github: r.github_url, x: r.x_url, website: r.website_url },
    aboutMd: r.about_md,
    responsibilitiesMd: r.responsibilities_md,
    projectsMd: r.projects_md,
    skills: r.skills,
    updatedAt: r.updated_at,
  }));

export const HistoryRowSchema = z
  .object({
    id: z.coerce.string(),
    action: z.enum(ProfileHistoryAction),
    details: z.object({
      section: z.enum(ProfileSection).optional(),
      fields: z.array(z.string()).optional(),
      added: z.array(z.string()).optional(),
      removed: z.array(z.string()).optional(),
    }),
    actor_name: z.string().nullable(),
    created_at: z.iso.datetime(),
  })
  .transform((r) => ({
    id: r.id,
    action: r.action,
    section: r.details.section ?? null,
    fields: r.details.fields ?? [],
    added: r.details.added ?? [],
    removed: r.details.removed ?? [],
    actorName: r.actor_name,
    createdAt: r.created_at,
  }));
