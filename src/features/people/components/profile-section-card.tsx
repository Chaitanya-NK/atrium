import type { ReactNode } from 'react';

interface ProfileSectionCardProps {
  title: string;
  /** Top-right slot: the ✎ button in 34D. */
  action?: ReactNode;
  children: ReactNode;
}

export function ProfileSectionCard({ title, action, children }: ProfileSectionCardProps) {
  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
      <header className="flex items-center gap-2">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {action ? <div className="ml-auto">{action}</div> : null}
      </header>
      {children}
    </section>
  );
}
