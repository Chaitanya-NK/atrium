'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { teamsApi } from '../api/teams.api';
import { teamKeys } from '../constants/teams.constants';
import type { DeleteTeamInput, SetMembersInput, TeamFormInput } from '../schemas/teams.schema';

export function useTeams() {
  return useQuery({ queryKey: teamKeys.list(), queryFn: teamsApi.list });
}

export function useTeam(id: string) {
  return useQuery({ queryKey: teamKeys.team(id), queryFn: () => teamsApi.get(id) });
}

/** Only fetched while the "Add people" dialog is open. */
export function useTeamCandidates(enabled: boolean) {
  return useQuery({ queryKey: teamKeys.candidates(), queryFn: teamsApi.candidates, enabled });
}

/** Any change to a team can show on the org chart and My team too. */
function useRefreshAfter() {
  const queryClient = useQueryClient();
  return (result: { ok: boolean }) => {
    if (!result.ok) return;
    void queryClient.invalidateQueries({ queryKey: teamKeys.all });
    void queryClient.invalidateQueries({ queryKey: ['org'] });
    // A move shows on the person's History tab.
    void queryClient.invalidateQueries({ queryKey: ['employees'] });
  };
}

export function useSaveTeam() {
  const onSuccess = useRefreshAfter();
  return useMutation({ mutationFn: (input: TeamFormInput) => teamsApi.save(input), onSuccess });
}

export function useDeleteTeam() {
  const onSuccess = useRefreshAfter();
  return useMutation({ mutationFn: (input: DeleteTeamInput) => teamsApi.remove(input), onSuccess });
}

export function useSetMembers() {
  const onSuccess = useRefreshAfter();
  return useMutation({
    mutationFn: (input: SetMembersInput) => teamsApi.setMembers(input),
    onSuccess,
  });
}
