import type { ReactNode } from 'react';

/** Pages made for printing: no sidebar, and a grey desk the paper sits on. */
export default function PrintLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="min-h-dvh bg-zinc-200 print:bg-white">{children}</div>;
}
