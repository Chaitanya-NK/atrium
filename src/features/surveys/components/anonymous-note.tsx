import { LockIcon } from '@kineticui/icons';
import type { ReactNode } from 'react';

/** The green "this is anonymous" line. */
export function AnonymousNote({ children }: { children: ReactNode }) {
  return (
    <p className="bg-success-soft text-success flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-sm">
      <LockIcon size={15} className="mt-0.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
