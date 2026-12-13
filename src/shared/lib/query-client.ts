import { QueryClient } from '@tanstack/react-query';

const ONE_MINUTE_MS = 60_000;

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: ONE_MINUTE_MS, retry: 1 },
    },
  });
}
