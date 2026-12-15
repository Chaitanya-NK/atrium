import type { ReactNode } from 'react';
import { BrandPanel } from './brand-panel';

interface AuthLayoutProps {
  /** Replaces the brand panel on the left, e.g. with an invite's first-day details. */
  panel?: ReactNode;
  children: ReactNode;
}

/** The signed-out pages' frame: brand on the left (wide screens), one narrow column on the right. */
export function AuthLayout({ panel, children }: AuthLayoutProps) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      {panel ?? <BrandPanel />}
      <section className="flex items-center justify-center p-8">
        <div className="flex w-full max-w-sm flex-col gap-6">{children}</div>
      </section>
    </main>
  );
}

/** Title and a line under it, at the top of every signed-out page. */
export function AuthHeader({ title, subtitle }: { title: ReactNode; subtitle: ReactNode }) {
  return (
    <header className="flex flex-col gap-2">
      <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="text-muted">{subtitle}</p>
    </header>
  );
}

/** A red box for a failed submit. */
export function AuthAlert({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="border-danger/40 bg-danger-soft text-danger rounded-xl border px-4 py-3 text-sm"
    >
      {children}
    </p>
  );
}
