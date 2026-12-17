'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { employeesApi } from '../api/employees.api';
import { employeeKeys, type EmployeeListFilters } from '../constants/employees.constants';
import type {
  CancelOffboardingInput,
  CreateEmployeeInput,
  OffboardInput,
  SendInviteInput,
  UpdateJobInput,
} from '../schemas/employees.schema';
import {
  cancelOffboardingAction,
  createEmployeeAction,
  offboardAction,
  sendInviteAction,
  updateJobAction,
} from '../server/employees.actions';

export function useEmployees(filters: EmployeeListFilters) {
  return useQuery({
    queryKey: employeeKeys.list(filters),
    queryFn: () => employeesApi.list(filters),
    placeholderData: keepPreviousData,
  });
}

export function useEmployeeFormOptions() {
  return useQuery({ queryKey: employeeKeys.formOptions(), queryFn: employeesApi.formOptions });
}

/** Returns the action result as-is: the form shows the specific rule that was broken. */
export function useCreateEmployee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateEmployeeInput) => createEmployeeAction(input),
    onSuccess: (result) => {
      if (result.ok) void queryClient.invalidateQueries({ queryKey: employeeKeys.all });
    },
  });
}

export function useSendInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SendInviteInput) => sendInviteAction(input),
    onSuccess: (result) => {
      if (result.ok) void queryClient.invalidateQueries({ queryKey: employeeKeys.all });
    },
  });
}

export function useEmployee(id: string) {
  return useQuery({ queryKey: employeeKeys.detail(id), queryFn: () => employeesApi.get(id) });
}

/** Refreshes everything employee-shaped after a save: the list shows titles and managers too. */
export function useUpdateJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateJobInput) => updateJobAction(input),
    onSuccess: (result) => {
      if (result.ok) void queryClient.invalidateQueries({ queryKey: employeeKeys.all });
    },
  });
}

export function useOffboard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: OffboardInput) => offboardAction(input),
    onSuccess: (result) => {
      if (result.ok) void queryClient.invalidateQueries({ queryKey: employeeKeys.all });
    },
  });
}

export function useCancelOffboarding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CancelOffboardingInput) => cancelOffboardingAction(input),
    onSuccess: (result) => {
      if (result.ok) void queryClient.invalidateQueries({ queryKey: employeeKeys.all });
    },
  });
}

/** Refreshed with everything else after any save: every save adds a history entry. */
export function useEmployeeHistory(id: string) {
  return useQuery({
    queryKey: employeeKeys.history(id),
    queryFn: () => employeesApi.history(id),
  });
}
