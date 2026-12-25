'use client';

import { useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { FULL_WEEK } from '../constants/projects.constants';

/** One colour per project, in order. Kinetic has no stacked bar, so this is drawn here. */
const PART_COLORS = [
  'var(--kn-accent)',
  'var(--kn-info)',
  'var(--kn-success)',
  'var(--kn-warning)',
  'var(--kn-subtle)',
];

export const partColor = (index: number) => PART_COLORS[index % PART_COLORS.length]!;

interface WeekBarProps {
  parts: readonly { code: string; name: string; allocation: number }[];
  total: number;
  /** A legend under the bar with each project's share. */
  legend?: boolean;
  className?: string;
}

/**
 * Someone's week split by project. Over a full week, the bar is measured against the total, so
 * it still fits and the parts keep their proportions.
 */
export function WeekBar({ parts, total, legend = false, className }: WeekBarProps) {
  const t = useTranslations('projects.week');
  const scale = Math.max(FULL_WEEK, total);
  return (
    <div className={cn('flex flex-col gap-2.5', className)}>
      <div
        role="img"
        aria-label={t('label', { total })}
        className="bg-surface-raised flex h-3 overflow-hidden rounded-full"
      >
        {parts.map((p, i) => (
          <span
            key={p.code}
            className="h-full first:rounded-l-full last:rounded-r-full"
            style={{ width: `${(p.allocation / scale) * 100}%`, background: partColor(i) }}
          />
        ))}
      </div>
      {legend && parts.length > 0 ? (
        <ul className="text-muted flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
          {parts.map((p, i) => (
            <li key={p.code} className="flex items-center gap-2">
              <span
                aria-hidden
                className="size-2 rounded-full"
                style={{ background: partColor(i) }}
              />
              {p.name} <span className="text-subtle font-mono text-xs">{p.allocation}%</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
