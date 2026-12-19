'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { attendanceApi } from '../api/attendance.api';
import { attendanceKeys } from '../constants/attendance.constants';
import type {
  CancelFixInput,
  ClockInInput,
  DecideFixInput,
  FixRequestInput,
} from '../schemas/attendance.schema';

export function useAttendanceToday() {
  return useQuery({ queryKey: attendanceKeys.today(), queryFn: attendanceApi.today, retry: false });
}

export function useAttendanceMonth(month: string) {
  return useQuery({
    queryKey: attendanceKeys.month(month),
    queryFn: () => attendanceApi.month(month),
    placeholderData: keepPreviousData,
  });
}

export function useMyFixes() {
  return useQuery({ queryKey: attendanceKeys.fixes(), queryFn: attendanceApi.myFixes });
}

export function useFixApprovals() {
  return useQuery({ queryKey: attendanceKeys.approvals(), queryFn: attendanceApi.approvals });
}

export function useTeamToday() {
  return useQuery({ queryKey: attendanceKeys.teamToday(), queryFn: attendanceApi.teamToday });
}

export function useTeamMonth(month: string) {
  return useQuery({
    queryKey: attendanceKeys.teamMonth(month),
    queryFn: () => attendanceApi.teamMonth(month),
    placeholderData: keepPreviousData,
  });
}

export function useAttendanceReport(month: string, department: string) {
  return useQuery({
    queryKey: attendanceKeys.report(month, department),
    queryFn: () => attendanceApi.report(month, department),
    placeholderData: keepPreviousData,
  });
}

/** Any change can show on today's card, the calendar, the fix lists and Home. */
function useRefresh() {
  const queryClient = useQueryClient();
  return (result: { ok: boolean }) => {
    if (!result.ok) return;
    void queryClient.invalidateQueries({ queryKey: attendanceKeys.all });
    void queryClient.invalidateQueries({ queryKey: ['home'] });
  };
}

export function useClockIn() {
  const onSuccess = useRefresh();
  return useMutation({
    mutationFn: (input: ClockInInput) => attendanceApi.clockIn(input),
    onSuccess,
  });
}

export function useClockOut() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: () => attendanceApi.clockOut({}), onSuccess });
}

export function useRequestFix() {
  const onSuccess = useRefresh();
  return useMutation({
    mutationFn: (input: FixRequestInput) => attendanceApi.requestFix(input),
    onSuccess,
  });
}

export function useCancelFix() {
  const onSuccess = useRefresh();
  return useMutation({
    mutationFn: (input: CancelFixInput) => attendanceApi.cancelFix(input),
    onSuccess,
  });
}

export function useDecideFix() {
  const onSuccess = useRefresh();
  return useMutation({
    mutationFn: (input: DecideFixInput) => attendanceApi.decideFix(input),
    onSuccess,
  });
}
