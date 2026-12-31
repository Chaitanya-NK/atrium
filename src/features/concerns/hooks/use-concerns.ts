'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { uploadToStorage } from '@/shared/lib/direct-upload';
import { concernsApi } from '../api/concerns.api';
import {
  concernKeys,
  type ConcernFileType,
  type ConcernOutcome,
} from '../constants/concerns.constants';
import type { CaseRef, ReportInput, UpdateCaseInput } from '../schemas/concerns.schema';

export const useMyConcerns = () =>
  useQuery({ queryKey: concernKeys.mine(), queryFn: concernsApi.mine });

/** Thrown for a rule the database gave, such as too_many_tries: the screen shows its words. */
export class ConcernRuleError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

/** A case for its reporter. found is false for a wrong code or someone else's case. */
export const useCase = (ref: CaseRef | null) =>
  useQuery({
    queryKey: concernKeys.case(ref ?? { id: null, code: null }),
    enabled: ref !== null,
    retry: false,
    queryFn: async () => {
      const result = await concernsApi.open(ref as CaseRef);
      if (!result.ok) throw new ConcernRuleError(result.code);
      return result.data;
    },
  });

/**
 * Uploads evidence to a case, one file at a time: the case gives a one-time upload permission,
 * the browser sends the file straight to storage, and the case marks it done. Returns the names
 * of the files that didn't make it.
 */
export async function uploadEvidence(
  ref: CaseRef,
  messageId: string | null,
  files: readonly File[],
) {
  const failed: string[] = [];
  for (const file of files) {
    try {
      const start = await concernsApi.startFile({
        ref,
        messageId,
        name: file.name,
        size: file.size,
        contentType: file.type as ConcernFileType,
      });
      if (!start.ok || !start.data.found) throw new Error('start');
      await uploadToStorage({ url: start.data.url, fields: start.data.fields }, file);
      const done = await concernsApi.fileReady({ ref, fileId: start.data.fileId });
      if (!done.ok || !done.data.found) throw new Error('ready');
    } catch {
      failed.push(file.name);
    }
  }
  return failed;
}

export function useReportConcern() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ input, files }: { input: ReportInput; files: readonly File[] }) => {
      const result = await concernsApi.report(input);
      if (!result.ok) return result;
      const ref: CaseRef = result.data.code
        ? { id: null, code: result.data.code }
        : { id: result.data.id, code: null };
      const failed = files.length > 0 ? await uploadEvidence(ref, null, files) : [];
      return { ok: true as const, data: { ...result.data, ref, failed } };
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: concernKeys.mine() }),
  });
}

export function useReplyCase(ref: CaseRef) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ body, files }: { body: string; files: readonly File[] }) => {
      const result = await concernsApi.reply({ ref, body });
      if (!result.ok) return result;
      if (!result.data.found) return { ok: false as const, code: 'not_found' as const };
      const failed =
        files.length > 0 ? await uploadEvidence(ref, result.data.messageId, files) : [];
      return { ok: true as const, data: { failed } };
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: concernKeys.case(ref) }),
  });
}

/** Opens one file of the case in a new tab, through a short-lived link. */
export async function openEvidence(ref: CaseRef, fileId: string): Promise<boolean> {
  const result = await concernsApi.fileUrl({ ref, fileId });
  if (!result.ok || !result.data.found) return false;
  window.open(result.data.url, '_blank', 'noopener');
  return true;
}

// ---- Handlers ----

export const useInbox = (tab: string) =>
  useQuery({
    queryKey: concernKeys.inbox(tab),
    queryFn: () => concernsApi.inbox(tab),
    placeholderData: keepPreviousData,
  });

export const useHandlerCase = (id: string) =>
  useQuery({ queryKey: concernKeys.handlerCase(id), queryFn: () => concernsApi.handlerCase(id) });

export const useConcernStats = (year: number) =>
  useQuery({
    queryKey: concernKeys.stats(year),
    queryFn: () => concernsApi.stats(year),
    placeholderData: keepPreviousData,
  });

function useRefreshHandling() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: concernKeys.all });
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };
}

export function useUpdateCase() {
  const refresh = useRefreshHandling();
  return useMutation({
    mutationFn: (i: UpdateCaseInput) => concernsApi.update(i),
    onSuccess: refresh,
  });
}

export function useHandlerReply() {
  const refresh = useRefreshHandling();
  return useMutation({
    mutationFn: (i: { id: string; body: string; internal: boolean }) => concernsApi.handlerReply(i),
    onSuccess: refresh,
  });
}

export function useCloseCase() {
  const refresh = useRefreshHandling();
  return useMutation({
    mutationFn: (i: { id: string; outcome: ConcernOutcome; note: string }) => concernsApi.close(i),
    onSuccess: refresh,
  });
}

export async function openHandlerFile(fileId: string): Promise<boolean> {
  const result = await concernsApi.handlerFileUrl({ fileId });
  if (!result.ok) return false;
  window.open(result.data.url, '_blank', 'noopener');
  return true;
}
