'use client';

import { useMutation } from '@tanstack/react-query';
import { authApi } from '../api/auth.api';

export function useRequestPasswordReset() {
  return useMutation({ mutationFn: authApi.requestPasswordReset });
}

export function useResetPassword() {
  return useMutation({ mutationFn: authApi.resetPassword });
}
