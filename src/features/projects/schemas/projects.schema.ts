import { z } from 'zod';
import {
  ALLOCATION_MAX,
  ALLOCATION_MIN,
  ALLOCATION_STEP,
  MEMBER_ROLE_MAX,
  MILESTONE_NAME_MAX,
  PROJECT_CLIENT_MAX,
  PROJECT_CODE_PATTERN,
  PROJECT_DESCRIPTION_MAX,
  PROJECT_NAME_MAX,
} from '../constants/projects.constants';
import {
  AllocationView,
  MilestoneStatus,
  ProjectHealth,
  ProjectStatus,
} from '../enums/projects.enums';

const PersonCardSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  title: z.string(),
  photoVersion: z.number().nullable(),
});
export type ProjectPerson = z.infer<typeof PersonCardSchema>;

export const ProjectSummarySchema = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  /** null: an internal project. */
  client: z.string().nullable(),
  billable: z.boolean(),
  status: z.enum(ProjectStatus),
  health: z.enum(ProjectHealth),
  lead: PersonCardSchema.nullable(),
  startDate: z.iso.date(),
  /** null: no end date yet. */
  endDate: z.iso.date().nullable(),
  milestonesDone: z.number().int(),
  milestonesTotal: z.number().int(),
  memberCount: z.number().int(),
  faces: z.array(PersonCardSchema),
  /** The viewer is on it now, or leads it. */
  isMine: z.boolean(),
});
export type ProjectSummary = z.infer<typeof ProjectSummarySchema>;

export const ProjectsOverviewSchema = z.object({
  projects: z.array(ProjectSummarySchema),
  canCreate: z.boolean(),
});
export type ProjectsOverview = z.infer<typeof ProjectsOverviewSchema>;

export const ProjectMemberSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  title: z.string(),
  photoVersion: z.number().nullable(),
  role: z.string(),
  /** Their share of the week on this project, in %. */
  allocation: z.number().int(),
  joinedOn: z.iso.date(),
  isLead: z.boolean(),
  onNotice: z.boolean(),
  /** Their share across every planning and active project, in %. */
  totalAllocation: z.number().int(),
});
export type ProjectMember = z.infer<typeof ProjectMemberSchema>;

export const MilestoneSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  dueDate: z.iso.date(),
  status: z.enum(MilestoneStatus),
  doneOn: z.iso.date().nullable(),
});
export type Milestone = z.infer<typeof MilestoneSchema>;

export const ProjectDetailSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  client: z.string().nullable(),
  billable: z.boolean(),
  status: z.enum(ProjectStatus),
  health: z.enum(ProjectHealth),
  leadId: z.uuid().nullable(),
  startDate: z.iso.date(),
  endDate: z.iso.date().nullable(),
  createdBy: z.string().nullable(),
  createdOn: z.iso.date(),
  canEdit: z.boolean(),
  members: z.array(ProjectMemberSchema),
  milestones: z.array(MilestoneSchema),
});
export type ProjectDetail = z.infer<typeof ProjectDetailSchema>;

const CandidateProjectSchema = z.object({
  projectId: z.uuid(),
  code: z.string(),
  name: z.string(),
  allocation: z.number().int(),
});
export type CandidateProject = z.infer<typeof CandidateProjectSchema>;

export const CandidateSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  title: z.string(),
  totalAllocation: z.number().int(),
  /** Their planning and active projects, biggest share first. */
  projects: z.array(CandidateProjectSchema),
});
export type Candidate = z.infer<typeof CandidateSchema>;
export const CandidatesSchema = z.object({ people: z.array(CandidateSchema) });

export const ProjectParamsSchema = z.object({ id: z.uuid() });

// ---- Forms and actions ----

const allocation = (message: string) =>
  z
    .number(message)
    .int(message)
    .min(ALLOCATION_MIN, message)
    .max(ALLOCATION_MAX, message)
    .multipleOf(ALLOCATION_STEP, message);

interface ProjectFormMessages {
  codeInvalid: string;
  nameRequired: string;
  nameTooLong: string;
  descriptionTooLong: string;
  clientTooLong: string;
  billableNeedsClient: string;
  leadRequired: string;
  allocationInvalid: string;
  startRequired: string;
  endBeforeStart: string;
}

export function projectFormSchema(m: ProjectFormMessages) {
  return z
    .object({
      /** Empty: a new project. */
      projectId: z.uuid().or(z.literal('')),
      code: z
        .string()
        .trim()
        .transform((value) => value.toUpperCase())
        .pipe(z.string().regex(PROJECT_CODE_PATTERN, m.codeInvalid)),
      name: z.string().trim().min(1, m.nameRequired).max(PROJECT_NAME_MAX, m.nameTooLong),
      description: z.string().trim().max(PROJECT_DESCRIPTION_MAX, m.descriptionTooLong),
      /** Empty: internal. */
      client: z.string().trim().max(PROJECT_CLIENT_MAX, m.clientTooLong),
      billable: z.boolean(),
      status: z.enum(ProjectStatus),
      health: z.enum(ProjectHealth),
      leadId: z.uuid(m.leadRequired),
      /** Only used for a new project: the lead joins with this share. */
      leadAllocation: allocation(m.allocationInvalid),
      startDate: z.iso.date(m.startRequired),
      /** Empty: no end date yet. */
      endDate: z.iso.date().or(z.literal('')),
    })
    .superRefine((values, ctx) => {
      if (values.billable && values.client === '') {
        ctx.addIssue({ code: 'custom', path: ['client'], message: m.billableNeedsClient });
      }
      if (values.endDate && values.endDate < values.startDate) {
        ctx.addIssue({ code: 'custom', path: ['endDate'], message: m.endBeforeStart });
      }
    });
}
export type ProjectFormInput = z.input<ReturnType<typeof projectFormSchema>>;
export type ProjectFormValues = z.output<ReturnType<typeof projectFormSchema>>;

interface MemberFormMessages {
  personRequired: string;
  roleRequired: string;
  roleTooLong: string;
  allocationInvalid: string;
  joinedRequired: string;
}

export function memberFormSchema(m: MemberFormMessages) {
  return z.object({
    projectId: z.uuid(),
    employeeId: z.uuid(m.personRequired),
    role: z.string().trim().min(1, m.roleRequired).max(MEMBER_ROLE_MAX, m.roleTooLong),
    allocation: allocation(m.allocationInvalid),
    /** Only used when adding someone. */
    joinedOn: z.iso.date(m.joinedRequired),
  });
}
export type MemberFormInput = z.input<ReturnType<typeof memberFormSchema>>;
export type MemberFormValues = z.output<ReturnType<typeof memberFormSchema>>;

export const RemoveMemberSchema = z.object({ projectId: z.uuid(), employeeId: z.uuid() });
export type RemoveMemberInput = z.infer<typeof RemoveMemberSchema>;

interface MilestoneFormMessages {
  nameRequired: string;
  nameTooLong: string;
  dueRequired: string;
}

export function milestoneFormSchema(m: MilestoneFormMessages) {
  return z.object({
    projectId: z.uuid(),
    /** Empty: a new milestone. */
    milestoneId: z.uuid().or(z.literal('')),
    name: z.string().trim().min(1, m.nameRequired).max(MILESTONE_NAME_MAX, m.nameTooLong),
    dueDate: z.iso.date(m.dueRequired),
    status: z.enum(MilestoneStatus),
  });
}
export type MilestoneFormInput = z.input<ReturnType<typeof milestoneFormSchema>>;
export type MilestoneFormValues = z.output<ReturnType<typeof milestoneFormSchema>>;

export const DeleteMilestoneSchema = z.object({ projectId: z.uuid(), milestoneId: z.uuid() });
export type DeleteMilestoneInput = z.infer<typeof DeleteMilestoneSchema>;

// ---- What the database returns ----

const PersonCardRowSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    title: z.string(),
    photo_version: z.number().nullable(),
  })
  .transform((r): ProjectPerson => ({
    id: r.id,
    name: r.name,
    title: r.title,
    photoVersion: r.photo_version,
  }));

/** Dates come back from postgres as Date objects at UTC midnight. */
const DateRowSchema = z.union([
  z.iso.date(),
  z.date().transform((d) => d.toISOString().slice(0, 10)),
]);

export const ProjectSummaryRowSchema = z
  .object({
    id: z.uuid(),
    code: z.string(),
    name: z.string(),
    description: z.string().nullable(),
    client: z.string().nullable(),
    billable: z.boolean(),
    status: z.enum(ProjectStatus),
    health: z.enum(ProjectHealth),
    lead: PersonCardRowSchema.nullable(),
    start_date: DateRowSchema,
    end_date: DateRowSchema.nullable(),
    milestones_done: z.number().int(),
    milestones_total: z.number().int(),
    member_count: z.number().int(),
    faces: z.array(PersonCardRowSchema),
    is_mine: z.boolean(),
  })
  .transform((r): ProjectSummary => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    client: r.client,
    billable: r.billable,
    status: r.status,
    health: r.health,
    lead: r.lead,
    startDate: r.start_date,
    endDate: r.end_date,
    milestonesDone: r.milestones_done,
    milestonesTotal: r.milestones_total,
    memberCount: r.member_count,
    faces: r.faces,
    isMine: r.is_mine,
  }));

export const ProjectRowSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  client: z.string().nullable(),
  billable: z.boolean(),
  status: z.enum(ProjectStatus),
  health: z.enum(ProjectHealth),
  lead_id: z.uuid().nullable(),
  start_date: DateRowSchema,
  end_date: DateRowSchema.nullable(),
  created_by: z.string().nullable(),
  created_on: DateRowSchema,
  can_edit: z.boolean(),
});

export const ProjectMemberRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    title: z.string(),
    photo_version: z.number().nullable(),
    role: z.string(),
    allocation: z.number().int(),
    joined_on: DateRowSchema,
    is_lead: z.boolean(),
    on_notice: z.boolean(),
    total_allocation: z.number().int(),
  })
  .transform((r): ProjectMember => ({
    id: r.employee_id,
    name: r.name,
    title: r.title,
    photoVersion: r.photo_version,
    role: r.role,
    allocation: r.allocation,
    joinedOn: r.joined_on,
    isLead: r.is_lead,
    onNotice: r.on_notice,
    totalAllocation: r.total_allocation,
  }));

export const MilestoneRowSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    due_date: DateRowSchema,
    status: z.enum(MilestoneStatus),
    done_on: DateRowSchema.nullable(),
  })
  .transform((r): Milestone => ({
    id: r.id,
    name: r.name,
    dueDate: r.due_date,
    status: r.status,
    doneOn: r.done_on,
  }));

export const CandidateRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    title: z.string(),
    total_allocation: z.number().int(),
    projects: z.array(
      z.object({
        project_id: z.uuid(),
        code: z.string(),
        name: z.string(),
        allocation: z.number().int(),
      }),
    ),
  })
  .transform((r): Candidate => ({
    id: r.employee_id,
    name: r.name,
    title: r.title,
    totalAllocation: r.total_allocation,
    projects: r.projects.map((p) => ({
      projectId: p.project_id,
      code: p.code,
      name: p.name,
      allocation: p.allocation,
    })),
  }));

export const SavedProjectRowSchema = z.object({ project_id: z.uuid() });
export const SavedMemberRowSchema = z.object({ total_allocation: z.number().int() });
export const SavedMilestoneRowSchema = z.object({ milestone_id: z.uuid() });

// ---- One person's projects, and the allocation grid ----

export const PersonProjectSchema = z.object({
  projectId: z.uuid(),
  code: z.string(),
  name: z.string(),
  client: z.string().nullable(),
  status: z.enum(ProjectStatus),
  health: z.enum(ProjectHealth),
  leadName: z.string().nullable(),
  role: z.string(),
  allocation: z.number().int(),
  joinedOn: z.iso.date(),
  /** null: still on it. */
  leftOn: z.iso.date().nullable(),
  endDate: z.iso.date().nullable(),
  nextMilestone: z.object({ name: z.string(), dueDate: z.iso.date() }).nullable(),
  /** Still on it, and it isn't completed. */
  isCurrent: z.boolean(),
  /** Takes part of their week: current, and planning or active. */
  counted: z.boolean(),
});
export type PersonProject = z.infer<typeof PersonProjectSchema>;
export const PersonProjectsSchema = z.object({ projects: z.array(PersonProjectSchema) });

export const PersonParamsSchema = z.object({ id: z.uuid() });

export const AllocationQuerySchema = z.object({ view: z.enum(AllocationView) });

const AllocationCellSchema = z.object({
  projectId: z.uuid(),
  code: z.string(),
  name: z.string(),
  status: z.enum(ProjectStatus),
  allocation: z.number().int(),
});
export type AllocationCell = z.infer<typeof AllocationCellSchema>;

export const AllocationRowSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  title: z.string(),
  photoVersion: z.number().nullable(),
  department: z.string(),
  /** Planning and active projects only. */
  totalAllocation: z.number().int(),
  /** Their open projects: planning, active and on hold. */
  projects: z.array(AllocationCellSchema),
});
export type AllocationRow = z.infer<typeof AllocationRowSchema>;
export const AllocationSchema = z.object({ people: z.array(AllocationRowSchema) });

export const PersonProjectRowSchema = z
  .object({
    project_id: z.uuid(),
    code: z.string(),
    name: z.string(),
    client: z.string().nullable(),
    status: z.enum(ProjectStatus),
    health: z.enum(ProjectHealth),
    lead_name: z.string().nullable(),
    role: z.string(),
    allocation: z.number().int(),
    joined_on: z.iso.date(),
    left_on: z.iso.date().nullable(),
    end_date: z.iso.date().nullable(),
    next_milestone: z.object({ name: z.string(), due_date: z.iso.date() }).nullable(),
    is_current: z.boolean(),
    counted: z.boolean(),
  })
  .transform((r): PersonProject => ({
    projectId: r.project_id,
    code: r.code,
    name: r.name,
    client: r.client,
    status: r.status,
    health: r.health,
    leadName: r.lead_name,
    role: r.role,
    allocation: r.allocation,
    joinedOn: r.joined_on,
    leftOn: r.left_on,
    endDate: r.end_date,
    nextMilestone: r.next_milestone
      ? { name: r.next_milestone.name, dueDate: r.next_milestone.due_date }
      : null,
    isCurrent: r.is_current,
    counted: r.counted,
  }));

export const AllocationRowRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    title: z.string(),
    photo_version: z.number().nullable(),
    department: z.string(),
    total_allocation: z.number().int(),
    projects: z.array(
      z.object({
        project_id: z.uuid(),
        code: z.string(),
        name: z.string(),
        status: z.enum(ProjectStatus),
        allocation: z.number().int(),
      }),
    ),
  })
  .transform((r): AllocationRow => ({
    id: r.employee_id,
    name: r.name,
    title: r.title,
    photoVersion: r.photo_version,
    department: r.department,
    totalAllocation: r.total_allocation,
    projects: r.projects.map((p) => ({
      projectId: p.project_id,
      code: p.code,
      name: p.name,
      status: p.status,
      allocation: p.allocation,
    })),
  }));
