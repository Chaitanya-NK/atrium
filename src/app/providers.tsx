'use client';

import { useState, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@kineticui/core/theme';
import { Toaster } from '@kineticui/ui';
import { makeQueryClient } from '@/shared/lib/query-client';

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  const [queryClient] = useState(makeQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultMode="dark" defaultAccent="lime">
        {children}
        <Toaster />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
