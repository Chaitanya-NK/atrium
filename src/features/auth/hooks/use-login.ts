'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { ROUTES } from '@/shared/constants/routes';
import { authApi } from '../api/auth.api';

export function useLogin() {
  const router = useRouter();
  return useMutation({
    mutationFn: authApi.login,
    onSuccess: (result) => {
      if (result.ok) router.replace(ROUTES.dashboard);
    },
  });
}
