'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { timesheetsApi } from '../api/timesheets.api';
import { timesheetKeys } from '../constants/timesheets.constants';
import type {
  DecideTimesheetInput,
  ReopenTimesheetInput,
  SaveWeekInput,
  SubmitWeekInput,
} from '../schemas/timesheets.schema';

export function useWeek(weekStart: string) {
  return useQuery({
    queryKey: timesheetKeys.week(weekStart),
    queryFn: () => timesheetsApi.week(weekStart),
  });
}

export function useMyWeeks() {
  return useQuery({ queryKey: timesheetKeys.mine(), queryFn: timesheetsApi.mine });
}

export function useTimesheetApprovals() {
  return useQuery({ queryKey: timesheetKeys.approvals(), queryFn: timesheetsApi.approvals });
}

export function useMissingTimesheets(weekStart: string) {
  return useQuery({
    queryKey: timesheetKeys.missing(weekStart),
    queryFn: () => timesheetsApi.missing(weekStart),
  });
}

/** Saving doesn't refetch the week: the grid already holds what was saved. */
export function useSaveWeek() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveWeekInput) => timesheetsApi.save(input),
    onSuccess: (result) => {
      if (result.ok) void queryClient.invalidateQueries({ queryKey: timesheetKeys.mine() });
    },
  });
}

export function useSubmitWeek() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SubmitWeekInput) => timesheetsApi.submit(input),
    onSuccess: (result) => {
      if (result.ok) void queryClient.invalidateQueries({ queryKey: timesheetKeys.all });
    },
  });
}

export function useDecideTimesheet() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: DecideTimesheetInput) => timesheetsApi.decide(input),
    onSuccess: (result) => {
      if (result.ok) {
        void queryClient.invalidateQueries({ queryKey: timesheetKeys.all });
        void queryClient.invalidateQueries({ queryKey: ['home'] });
      }
    },
  });
}

export function useProjectHours(projectId: string, from: string, to: string) {
  return useQuery({
    queryKey: timesheetKeys.project(projectId, from, to),
    queryFn: () => timesheetsApi.project(projectId, from, to),
  });
}

export function useTimesheetReport(month: string) {
  return useQuery({
    queryKey: timesheetKeys.report(month),
    queryFn: () => timesheetsApi.report(month),
  });
}

export function useReopenTimesheet() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ReopenTimesheetInput) => timesheetsApi.reopen(input),
    onSuccess: (result) => {
      if (result.ok) void queryClient.invalidateQueries({ queryKey: timesheetKeys.all });
    },
  });
}
