import type { ReactNode } from 'react';
import type { IconComponent } from '@kineticui/icons';
import { cn } from '@kineticui/core';

interface FormCardProps {
  icon: IconComponent;
  title: string;
  /** One column instead of two. */
  wide?: boolean;
  children: ReactNode;
}

/** A titled card of form fields, two columns wide unless `wide`. */
export function FormCard({ icon: Icon, title, wide = false, children }: FormCardProps) {
  return (
    <section className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <Icon size={16} className="text-accent" aria-hidden /> {title}
      </h2>
      <div className={cn('grid gap-4', wide ? '' : 'sm:grid-cols-2')}>{children}</div>
    </section>
  );
}
