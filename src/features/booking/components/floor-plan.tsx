'use client';

import { useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import type { Space } from '../schemas/booking.schema';

const STRIPES =
  'bg-[repeating-linear-gradient(45deg,var(--color-surface-raised)_0_3px,transparent_3px_6px)] text-subtle';

/** How a desk looks on the plan for its state today. */
function deskLook(s: Space): string {
  const near = s.bookings.some((b) => b.near);
  switch (s.state) {
    case 'mine':
      return 'bg-accent text-accent-foreground border-accent';
    case 'free':
      return 'bg-accent-soft text-accent-soft-foreground border-accent/40 hover:border-accent';
    case 'partly':
      return 'bg-accent-soft/40 text-accent-soft-foreground border-accent/40 border-dashed hover:border-accent';
    case 'taken':
      return near
        ? 'bg-info-soft text-info border-info/60'
        : 'bg-surface-raised text-subtle border-border';
    default:
      return cn('border-border', STRIPES);
  }
}

interface FloorPlanProps {
  width: number;
  height: number;
  spaces: readonly Space[];
  selected: string | null;
  onSelect: (id: string) => void;
}

/** The floor as a plan: desks you can click, rooms as outlines. Positions are grid cells. */
export function FloorPlan({ width, height, spaces, selected, onSelect }: FloorPlanProps) {
  const t = useTranslations('booking.plan');
  const box = (s: Space) => ({
    left: `${(s.x / width) * 100}%`,
    top: `${(s.y / height) * 100}%`,
    width: `${(s.w / width) * 100}%`,
    height: `${(s.h / height) * 100}%`,
  });

  return (
    <div className="flex flex-col gap-3">
      <div
        className="border-border bg-background relative w-full overflow-hidden rounded-xl border"
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        {spaces
          .filter((s) => s.kind === 'room')
          .map((s) => (
            <div
              key={s.id}
              className="border-border-strong text-subtle absolute flex items-center justify-center rounded-lg border border-dashed p-1 text-center text-xs"
              style={box(s)}
            >
              {t('room', { name: s.name, capacity: s.capacity ?? 0 })}
            </div>
          ))}
        {spaces
          .filter((s) => s.kind === 'desk')
          .map((s) => {
            const who = s.bookings.find((b) => b.mine) ?? s.bookings.find((b) => b.initials);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelect(s.id)}
                aria-pressed={selected === s.id}
                aria-label={t('desk', { name: s.name, state: t(`states.${s.state}`) })}
                className={cn(
                  'absolute flex flex-col items-center justify-center rounded-lg border transition-colors',
                  deskLook(s),
                  selected === s.id &&
                    'ring-foreground ring-2 ring-offset-2 ring-offset-[var(--color-background)]',
                )}
                style={box(s)}
              >
                <span className="font-mono text-[11px] font-semibold">{s.name}</span>
                {who ? (
                  <span className="text-[10px] opacity-85">
                    {who.mine ? t('you') : who.initials}
                  </span>
                ) : null}
              </button>
            );
          })}
      </div>
      <ul className="text-muted flex flex-wrap gap-4 text-xs">
        {(
          [
            ['free', 'bg-accent-soft border-accent/40'],
            ['taken', 'bg-surface-raised border-border'],
            ['near', 'bg-info-soft border-info/60'],
            ['mine', 'bg-accent border-accent'],
            ['blocked', cn('border-border', STRIPES)],
          ] as const
        ).map(([key, look]) => (
          <li key={key} className="flex items-center gap-1.5">
            <span className={cn('size-3 rounded border', look)} aria-hidden />
            {t(`legend.${key}`)}
          </li>
        ))}
      </ul>
    </div>
  );
}
