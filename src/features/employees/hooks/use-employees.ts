'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { employeesApi } from '../api/employees.api';
import { employeeKeys, type EmployeeListFilters } from '../constants/employees.constants';
import type { CreateEmployeeInput, SendInviteInput } from '../schemas/employees.schema';
import { createEmployeeAction, sendInviteAction } from '../server/employees.actions';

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
