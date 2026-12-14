import type { ReactNode } from 'react';

interface RailCardProps {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
}

export function RailCard({ title, icon, children }: RailCardProps) {
  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-4">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}
