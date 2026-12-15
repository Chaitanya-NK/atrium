'use client';

import { useMutation } from '@tanstack/react-query';
import { authApi } from '../api/auth.api';

export function useAcceptInvite() {
  return useMutation({ mutationFn: authApi.acceptInvite });
}
