import Link from 'next/link';
import type { ReactNode } from 'react';
import { StatCard } from '@kineticui/ui';

interface StatLinkProps {
  href: string;
  label: string;
  value: ReactNode;
  hint?: string;
  icon: ReactNode;
}

/** A Kinetic StatCard that is also a link to the related page. */
export function StatLink({ href, label, value, hint, icon }: StatLinkProps) {
  return (
    <Link
      href={href}
      className="block h-full rounded-2xl transition-transform hover:-translate-y-0.5"
    >
      <StatCard label={label} value={value} hint={hint} icon={icon} className="h-full" />
    </Link>
  );
}
