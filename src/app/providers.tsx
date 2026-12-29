'use client';

import { useState, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@kineticui/core/theme';
import { LocaleProvider, Toaster } from '@kineticui/ui';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { makeQueryClient } from '@/shared/lib/query-client';

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  const [queryClient] = useState(makeQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      {/* Kinetic's own dates, numbers and money: Indian English, office time, rupees. */}
      <LocaleProvider locale="en-IN" timeZone={APP_TIME_ZONE} currency="INR">
        <ThemeProvider defaultMode="dark" defaultAccent="lime">
          {children}
          <Toaster />
        </ThemeProvider>
      </LocaleProvider>
    </QueryClientProvider>
  );
}
