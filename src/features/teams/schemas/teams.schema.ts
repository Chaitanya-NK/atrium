import { z } from 'zod';
import { TEAM_DESCRIPTION_MAX, TEAM_NAME_MAX } from '../constants/teams.constants';

const PersonCardSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  title: z.string(),
  photoVersion: z.number().nullable(),
});
export type TeamPerson = z.infer<typeof PersonCardSchema>;

export const TeamSummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  departmentId: z.uuid(),
  department: z.string(),
  lead: PersonCardSchema.nullable(),
  memberCount: z.number().int(),
  outToday: z.number().int(),
  faces: z.array(PersonCardSchema),
});
export type TeamSummary = z.infer<typeof TeamSummarySchema>;

const UnassignedSchema = z.object({ id: z.uuid(), name: z.string(), title: z.string() });

export const TeamsOverviewSchema = z.object({
  teams: z.array(TeamSummarySchema),
  canManage: z.boolean(),
  /** People not in any team. Only for those who manage teams; empty for everyone else. */
  unassigned: z.array(UnassignedSchema),
  /** For the "New team" form. Empty unless canManage. */
  departments: z.array(z.object({ id: z.uuid(), name: z.string() })),
});
export type TeamsOverview = z.infer<typeof TeamsOverviewSchema>;

export enum MemberToday {
  Working = 'working',
  Leave = 'leave',
  Holiday = 'holiday',
}

export const TeamMemberSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  title: z.string(),
  photoVersion: z.number().nullable(),
  managerName: z.string().nullable(),
  location: z.string(),
  isLead: z.boolean(),
  onNotice: z.boolean(),
  today: z.object({
    status: z.enum(MemberToday),
    label: z.string().nullable(),
    until: z.iso.date().nullable(),
  }),
  nextLeave: z.object({ start: z.iso.date(), end: z.iso.date() }).nullable(),
});
export type TeamMember = z.infer<typeof TeamMemberSchema>;

export const TeamDetailSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  departmentId: z.uuid(),
  department: z.string(),
  leadId: z.uuid().nullable(),
  canManage: z.boolean(),
  members: z.array(TeamMemberSchema),
  /** Every team, for "Move to". Empty unless canManage. */
  otherTeams: z.array(z.object({ id: z.uuid(), name: z.string(), department: z.string() })),
  departments: z.array(z.object({ id: z.uuid(), name: z.string() })),
});
export type TeamDetail = z.infer<typeof TeamDetailSchema>;

export const CandidateSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  title: z.string(),
  teamId: z.uuid().nullable(),
  teamName: z.string().nullable(),
});
export type Candidate = z.infer<typeof CandidateSchema>;
export const CandidatesSchema = z.object({ people: z.array(CandidateSchema) });

export const TeamParamsSchema = z.object({ id: z.uuid() });

// ---- Forms and actions ----

interface TeamFormMessages {
  nameRequired: string;
  nameTooLong: string;
  departmentRequired: string;
  descriptionTooLong: string;
}

export function teamFormSchema(m: TeamFormMessages) {
  return z.object({
    /** Empty: a new team. */
    teamId: z.uuid().or(z.literal('')),
    name: z.string().trim().min(1, m.nameRequired).max(TEAM_NAME_MAX, m.nameTooLong),
    departmentId: z.uuid(m.departmentRequired),
    leadId: z.uuid().or(z.literal('')),
    description: z.string().trim().max(TEAM_DESCRIPTION_MAX, m.descriptionTooLong),
  });
}
export type TeamFormInput = z.input<ReturnType<typeof teamFormSchema>>;
export type TeamFormValues = z.output<ReturnType<typeof teamFormSchema>>;

export const DeleteTeamSchema = z.object({ teamId: z.uuid() });
export type DeleteTeamInput = z.infer<typeof DeleteTeamSchema>;

export const SetMembersSchema = z.object({
  /** Empty: take them out of their team. */
  teamId: z.uuid().or(z.literal('')),
  employeeIds: z.array(z.uuid()).min(1),
});
export type SetMembersInput = z.infer<typeof SetMembersSchema>;

// ---- What the database returns ----

const PersonCardRowSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    title: z.string(),
    photo_version: z.number().nullable(),
  })
  .transform((r): TeamPerson => ({
    id: r.id,
    name: r.name,
    title: r.title,
    photoVersion: r.photo_version,
  }));

export const TeamSummaryRowSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    description: z.string().nullable(),
    department_id: z.uuid(),
    department: z.string(),
    lead: PersonCardRowSchema.nullable(),
    member_count: z.number().int(),
    out_today: z.number().int(),
    faces: z.array(PersonCardRowSchema),
  })
  .transform((r): TeamSummary => ({
    id: r.id,
    name: r.name,
    description: r.description,
    departmentId: r.department_id,
    department: r.department,
    lead: r.lead,
    memberCount: r.member_count,
    outToday: r.out_today,
    faces: r.faces,
  }));

export const UnassignedRowSchema = z
  .object({ employee_id: z.uuid(), name: z.string(), title: z.string() })
  .transform((r) => ({ id: r.employee_id, name: r.name, title: r.title }));

export const TeamRowSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  department_id: z.uuid(),
  department: z.string(),
  lead_id: z.uuid().nullable(),
  can_manage: z.boolean(),
});

export const TeamMemberRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    title: z.string(),
    photo_version: z.number().nullable(),
    manager_name: z.string().nullable(),
    location: z.string(),
    is_lead: z.boolean(),
    on_notice: z.boolean(),
    today: z.enum(MemberToday),
    today_label: z.string().nullable(),
    leave_until: z.iso.date().nullable(),
    next_leave: z.object({ start: z.iso.date(), end: z.iso.date() }).nullable(),
  })
  .transform((r): TeamMember => ({
    id: r.employee_id,
    name: r.name,
    title: r.title,
    photoVersion: r.photo_version,
    managerName: r.manager_name,
    location: r.location,
    isLead: r.is_lead,
    onNotice: r.on_notice,
    today: { status: r.today, label: r.today_label, until: r.leave_until },
    nextLeave: r.next_leave,
  }));

export const CandidateRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    title: z.string(),
    team_id: z.uuid().nullable(),
    team_name: z.string().nullable(),
  })
  .transform((r): Candidate => ({
    id: r.employee_id,
    name: r.name,
    title: r.title,
    teamId: r.team_id,
    teamName: r.team_name,
  }));

export const SavedTeamRowSchema = z.object({ team_id: z.uuid() });
export const MovedRowSchema = z.object({ moved: z.number().int() });
