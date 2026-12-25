'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { projectsApi } from '../api/projects.api';
import { projectKeys } from '../constants/projects.constants';
import type { AllocationView } from '../enums/projects.enums';
import type {
  DeleteMilestoneInput,
  MemberFormInput,
  MilestoneFormInput,
  ProjectFormInput,
  RemoveMemberInput,
} from '../schemas/projects.schema';

export function useProjects() {
  return useQuery({ queryKey: projectKeys.list(), queryFn: projectsApi.list });
}

export function useProject(id: string) {
  return useQuery({ queryKey: projectKeys.project(id), queryFn: () => projectsApi.get(id) });
}

export function useMyProjects() {
  return useQuery({ queryKey: projectKeys.mine(), queryFn: projectsApi.mine });
}

export function usePersonProjects(employeeId: string) {
  return useQuery({
    queryKey: projectKeys.person(employeeId),
    queryFn: () => projectsApi.person(employeeId),
  });
}

export function useAllocation(view: AllocationView) {
  return useQuery({
    queryKey: projectKeys.allocation(view),
    queryFn: () => projectsApi.allocation(view),
  });
}

/** Only fetched while a form that picks people is open. */
export function useProjectCandidates(enabled: boolean) {
  return useQuery({ queryKey: projectKeys.candidates(), queryFn: projectsApi.candidates, enabled });
}

/** Any change can move someone's week, so every project view refreshes. */
function useRefreshAfter() {
  const queryClient = useQueryClient();
  return (result: { ok: boolean }) => {
    if (result.ok) void queryClient.invalidateQueries({ queryKey: projectKeys.all });
  };
}

export function useSaveProject() {
  const onSuccess = useRefreshAfter();
  return useMutation({
    mutationFn: (input: ProjectFormInput) => projectsApi.save(input),
    onSuccess,
  });
}

export function useSaveMember() {
  const onSuccess = useRefreshAfter();
  return useMutation({
    mutationFn: (input: MemberFormInput) => projectsApi.saveMember(input),
    onSuccess,
  });
}

export function useRemoveMember() {
  const onSuccess = useRefreshAfter();
  return useMutation({
    mutationFn: (input: RemoveMemberInput) => projectsApi.removeMember(input),
    onSuccess,
  });
}

export function useSaveMilestone() {
  const onSuccess = useRefreshAfter();
  return useMutation({
    mutationFn: (input: MilestoneFormInput) => projectsApi.saveMilestone(input),
    onSuccess,
  });
}

export function useDeleteMilestone() {
  const onSuccess = useRefreshAfter();
  return useMutation({
    mutationFn: (input: DeleteMilestoneInput) => projectsApi.deleteMilestone(input),
    onSuccess,
  });
}
