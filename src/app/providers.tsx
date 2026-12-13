'use client';

import type { ReactNode } from 'react';
import { ThemeProvider } from '@kineticui/core/theme';
import { Toaster } from '@kineticui/ui';

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <ThemeProvider defaultMode="dark" defaultAccent="lime">
      {children}
      <Toaster />
    </ThemeProvider>
  );
}
