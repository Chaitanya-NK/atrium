import { QueryCache, QueryClient } from '@tanstack/react-query';
import { ROUTES } from '@/shared/constants/routes';
import { HttpStatus } from '@/shared/enums/http-status.enum';
import { ApiError } from './api-error';

const ONE_MINUTE_MS = 60_000;

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => {
        if (error instanceof ApiError && error.status === HttpStatus.Unauthorized) {
          window.location.assign(ROUTES.login);
        }
      },
    }),
    defaultOptions: {
      queries: { staleTime: ONE_MINUTE_MS, retry: 1 },
    },
  });
}
