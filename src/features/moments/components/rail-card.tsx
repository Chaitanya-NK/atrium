import type { ReactNode } from 'react';

interface RailCardProps {
  title: string;
  children: ReactNode;
}

export function RailCard({ title, children }: RailCardProps) {
  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-4">
      <h2 className="text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}
