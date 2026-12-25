import 'server-only';
import { callFn, execFn } from '@/server/db/call';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';
import type { AllocationView } from '../enums/projects.enums';
import {
  AllocationRowRowSchema,
  CandidateRowSchema,
  MilestoneRowSchema,
  ProjectMemberRowSchema,
  ProjectRowSchema,
  ProjectSummaryRowSchema,
  SavedMemberRowSchema,
  SavedMilestoneRowSchema,
  PersonProjectRowSchema,
  SavedProjectRowSchema,
  type AllocationRow,
  type PersonProject,
  type Candidate,
  type DeleteMilestoneInput,
  type MemberFormValues,
  type MilestoneFormValues,
  type ProjectDetail,
  type ProjectFormValues,
  type ProjectsOverview,
  type RemoveMemberInput,
} from '../schemas/projects.schema';

export const projectsRepository = {
  /** canCreate comes from the viewer's roles; the SQL checks project.create when saving. */
  async list(actorId: string, canCreate: boolean): Promise<ProjectsOverview> {
    const projects = await callFn('project_list', [actorId], ProjectSummaryRowSchema);
    return { projects, canCreate };
  },

  /** null: no such project (the route answers 404). */
  async get(actorId: string, projectId: string): Promise<ProjectDetail | null> {
    const [[project], members, milestones] = await Promise.all([
      callFn('project_get', [actorId, projectId], ProjectRowSchema),
      callFn('project_list_members', [actorId, projectId], ProjectMemberRowSchema),
      callFn('project_list_milestones', [actorId, projectId], MilestoneRowSchema),
    ]);
    if (!project) return null;
    return {
      id: project.id,
      code: project.code,
      name: project.name,
      description: project.description,
      client: project.client,
      billable: project.billable,
      status: project.status,
      health: project.health,
      leadId: project.lead_id,
      startDate: project.start_date,
      endDate: project.end_date,
      createdBy: project.created_by,
      createdOn: project.created_on,
      canEdit: project.can_edit,
      members,
      milestones,
    };
  },

  /** employeeId null: the viewer's own. */
  personProjects(actorId: string, employeeId: string | null): Promise<PersonProject[]> {
    return callFn('project_person_list', [actorId, employeeId], PersonProjectRowSchema);
  },

  allocation(actorId: string, view: AllocationView): Promise<AllocationRow[]> {
    return callFn('project_allocation_grid', [actorId, view], AllocationRowRowSchema);
  },

  candidates(actorId: string): Promise<Candidate[]> {
    return callFn('project_list_candidates', [actorId], CandidateRowSchema);
  },

  async save(actorId: string, input: ProjectFormValues): Promise<{ projectId: string }> {
    const [row] = await callFn(
      'project_save',
      [
        actorId,
        input.projectId || null,
        input.code,
        input.name,
        input.description || null,
        input.client || null,
        input.billable,
        input.status,
        input.health,
        input.leadId,
        input.leadAllocation,
        input.startDate,
        input.endDate || null,
      ],
      SavedProjectRowSchema,
    );
    if (!row) throw new Error('project_save returned no row');
    return { projectId: row.project_id };
  },

  /** Returns the person's new total across projects, for the "over a full week" note. */
  async saveMember(actorId: string, input: MemberFormValues): Promise<{ totalAllocation: number }> {
    const [row] = await callFn(
      'project_member_save',
      [actorId, input.projectId, input.employeeId, input.role, input.allocation, input.joinedOn],
      SavedMemberRowSchema,
    );
    if (!row) throw new Error('project_member_save returned no row');
    return { totalAllocation: row.total_allocation };
  },

  removeMember(actorId: string, input: RemoveMemberInput): Promise<void> {
    return execFn('project_member_remove', [
      actorId,
      input.projectId,
      input.employeeId,
      todayIn(APP_TIME_ZONE),
    ]);
  },

  async saveMilestone(
    actorId: string,
    input: MilestoneFormValues,
  ): Promise<{ milestoneId: string }> {
    const [row] = await callFn(
      'project_milestone_save',
      [
        actorId,
        input.projectId,
        input.milestoneId || null,
        input.name,
        input.dueDate,
        input.status,
        todayIn(APP_TIME_ZONE),
      ],
      SavedMilestoneRowSchema,
    );
    if (!row) throw new Error('project_milestone_save returned no row');
    return { milestoneId: row.milestone_id };
  },

  deleteMilestone(actorId: string, input: DeleteMilestoneInput): Promise<void> {
    return execFn('project_milestone_delete', [actorId, input.projectId, input.milestoneId]);
  },
};
