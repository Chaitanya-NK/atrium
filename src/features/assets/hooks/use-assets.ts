'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { assetsApi } from '../api/assets.api';
import { assetKeys } from '../constants/assets.constants';
import type {
  CancelRequestInput,
  DecideFormInput,
  RequestFormInput,
  AssetFormInput,
  AssignFormInput,
  StatusFormInput,
  TakeBackFormInput,
} from '../schemas/assets.schema';

export function useAssets() {
  return useQuery({ queryKey: assetKeys.list(), queryFn: assetsApi.list });
}

export function useAsset(id: string) {
  return useQuery({ queryKey: assetKeys.asset(id), queryFn: () => assetsApi.get(id) });
}

export function useMyAssets() {
  return useQuery({ queryKey: assetKeys.mine(), queryFn: assetsApi.mine });
}

/** Only fetched while one of IT's forms is open. */
export function useAssetOptions(enabled: boolean) {
  return useQuery({ queryKey: assetKeys.options(), queryFn: assetsApi.options, enabled });
}

/** A change moves counts, tags and someone's own list, so every asset view refreshes. */
function useRefreshAfter() {
  const queryClient = useQueryClient();
  return (result: { ok: boolean }) => {
    if (result.ok) void queryClient.invalidateQueries({ queryKey: assetKeys.all });
  };
}

export function useSaveAsset() {
  const onSuccess = useRefreshAfter();
  return useMutation({ mutationFn: (input: AssetFormInput) => assetsApi.save(input), onSuccess });
}

export function useAssignAsset() {
  const onSuccess = useRefreshAfter();
  return useMutation({
    mutationFn: (input: AssignFormInput) => assetsApi.assign(input),
    onSuccess,
  });
}

export function useTakeBackAsset() {
  const onSuccess = useRefreshAfter();
  return useMutation({
    mutationFn: (input: TakeBackFormInput) => assetsApi.takeBack(input),
    onSuccess,
  });
}

export function useChangeAssetStatus() {
  const onSuccess = useRefreshAfter();
  return useMutation({
    mutationFn: (input: StatusFormInput) => assetsApi.changeStatus(input),
    onSuccess,
  });
}

export function useAssetRequests(enabled: boolean) {
  return useQuery({ queryKey: assetKeys.requests(), queryFn: assetsApi.requests, enabled });
}

export function useMyAssetRequests() {
  return useQuery({ queryKey: assetKeys.myRequests(), queryFn: assetsApi.myRequests });
}

export function useLeavers(enabled: boolean) {
  return useQuery({ queryKey: assetKeys.leaving(), queryFn: assetsApi.leaving, enabled });
}

export function usePersonAssets(employeeId: string) {
  return useQuery({
    queryKey: assetKeys.person(employeeId),
    queryFn: () => assetsApi.person(employeeId),
  });
}

export function useHandover(employeeId: string) {
  return useQuery({
    queryKey: assetKeys.handover(employeeId),
    queryFn: () => assetsApi.handover(employeeId),
  });
}

export function useCreateRequest() {
  const onSuccess = useRefreshAfter();
  return useMutation({
    mutationFn: (input: RequestFormInput) => assetsApi.createRequest(input),
    onSuccess,
  });
}

export function useCancelRequest() {
  const onSuccess = useRefreshAfter();
  return useMutation({
    mutationFn: (input: CancelRequestInput) => assetsApi.cancelRequest(input),
    onSuccess,
  });
}

export function useDecideRequest() {
  const onSuccess = useRefreshAfter();
  return useMutation({
    mutationFn: (input: DecideFormInput) => assetsApi.decide(input),
    onSuccess,
  });
}
