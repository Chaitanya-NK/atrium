import type { ReactNode } from 'react';
import { cn } from '@kineticui/core';

interface ProfileSectionCardProps {
  title: ReactNode;
  /** Small icon before the title, in the accent colour. */
  icon?: ReactNode;
  /** Right side of the title row: the ✎ button, or a "See all" link. */
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** The card every profile section sits in, so they all line up. */
export function ProfileSectionCard({
  title,
  icon,
  action,
  className,
  children,
}: ProfileSectionCardProps) {
  return (
    <section
      className={cn(
        'border-border bg-surface flex flex-col gap-3.5 rounded-2xl border p-5',
        className,
      )}
    >
      <header className="flex min-h-[30px] items-center gap-2">
        {icon ? (
          <span aria-hidden className="text-accent [&_svg]:size-4">
            {icon}
          </span>
        ) : null}
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {action ? <div className="ml-auto">{action}</div> : null}
      </header>
      {children}
    </section>
  );
}
