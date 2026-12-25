import { httpClient } from '@/shared/lib/http-client';
import { PROJECTS_ENDPOINTS } from '../constants/projects.constants';
import type { AllocationView } from '../enums/projects.enums';
import {
  AllocationSchema,
  CandidatesSchema,
  PersonProjectsSchema,
  ProjectDetailSchema,
  ProjectsOverviewSchema,
} from '../schemas/projects.schema';
import {
  deleteMilestoneAction,
  removeMemberAction,
  saveMemberAction,
  saveMilestoneAction,
  saveProjectAction,
} from '../server/projects.actions';

export const projectsApi = {
  list: () => httpClient.get(PROJECTS_ENDPOINTS.list, {}, ProjectsOverviewSchema),
  get: (id: string) => httpClient.get(PROJECTS_ENDPOINTS.project(id), {}, ProjectDetailSchema),
  candidates: () => httpClient.get(PROJECTS_ENDPOINTS.candidates, {}, CandidatesSchema),
  mine: () => httpClient.get(PROJECTS_ENDPOINTS.mine, {}, PersonProjectsSchema),
  person: (id: string) => httpClient.get(PROJECTS_ENDPOINTS.person(id), {}, PersonProjectsSchema),
  allocation: (view: AllocationView) =>
    httpClient.get(PROJECTS_ENDPOINTS.allocation, { view }, AllocationSchema),
  save: saveProjectAction,
  saveMember: saveMemberAction,
  removeMember: removeMemberAction,
  saveMilestone: saveMilestoneAction,
  deleteMilestone: deleteMilestoneAction,
};
