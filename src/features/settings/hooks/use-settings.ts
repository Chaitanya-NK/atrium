'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { settingsApi } from '../api/settings.api';
import { settingsKeys } from '../constants/settings.constants';
import type {
  ChangePasswordInput,
  SavePreferencesInput,
  SignOutInput,
} from '../schemas/settings.schema';

export function useSignIn() {
  return useQuery({ queryKey: settingsKeys.signIn(), queryFn: settingsApi.signIn });
}

function useRefreshSignIn() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: settingsKeys.signIn() });
}

export function useSavePreferences() {
  return useMutation({
    mutationFn: (input: SavePreferencesInput) => settingsApi.savePreferences(input),
  });
}

export function useChangePassword() {
  const refresh = useRefreshSignIn();
  return useMutation({
    mutationFn: (input: ChangePasswordInput) => settingsApi.changePassword(input),
    onSuccess: refresh,
  });
}

export function useSignOutSessions() {
  const refresh = useRefreshSignIn();
  return useMutation({
    mutationFn: (input: SignOutInput) => settingsApi.signOut(input),
    onSuccess: refresh,
  });
}

export function useUnlinkGoogle() {
  const refresh = useRefreshSignIn();
  return useMutation({ mutationFn: () => settingsApi.unlinkGoogle({}), onSuccess: refresh });
}
