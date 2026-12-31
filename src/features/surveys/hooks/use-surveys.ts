'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { surveysApi } from '../api/surveys.api';
import { surveysKeys } from '../constants/surveys.constants';
import type { AnswerInput, SurveySaveInput } from '../schemas/surveys.schema';

export const useMySurveys = () =>
  useQuery({ queryKey: surveysKeys.mine(), queryFn: surveysApi.mine });

export const useQuestions = (roundId: string | null) =>
  useQuery({
    queryKey: surveysKeys.questions(roundId ?? ''),
    queryFn: () => surveysApi.questions(roundId ?? ''),
    enabled: roundId !== null,
    staleTime: Infinity,
  });

export const useManageSurveys = () =>
  useQuery({ queryKey: surveysKeys.manage(), queryFn: surveysApi.manage });

export const useTemplates = (enabled: boolean) =>
  useQuery({ queryKey: surveysKeys.templates(), queryFn: surveysApi.templates, enabled });

export const useSurvey = (id: string | null) =>
  useQuery({
    queryKey: surveysKeys.survey(id ?? ''),
    queryFn: () => surveysApi.get(id ?? ''),
    enabled: id !== null,
  });

function useRefresh() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: surveysKeys.all });
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };
}

export function useAnswerSurvey() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (i: AnswerInput) => surveysApi.answer(i), onSuccess: refresh });
}

export function useSaveSurvey() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (i: SurveySaveInput) => surveysApi.save(i),
    onSuccess: refresh,
  });
}

export function useStopSurvey() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (id: string) => surveysApi.stop({ id }), onSuccess: refresh });
}

export function useDeleteSurvey() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (id: string) => surveysApi.remove({ id }), onSuccess: refresh });
}
