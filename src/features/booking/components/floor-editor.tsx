'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import type { SetupSpace } from '../schemas/booking.schema';

export type EditorTool = 'select' | 'desk' | 'room';
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface FloorEditorProps {
  width: number;
  height: number;
  spaces: readonly SetupSpace[];
  selected: string | null;
  tool: EditorTool;
  /** Where spaces are being moved to while their save is on the way. */
  pending: Record<string, Box>;
  onSelect: (id: string | null) => void;
  /** A click on an empty spot with the Desk or Room tool: the top-left cell. */
  onPlace: (x: number, y: number) => void;
  onChange: (space: SetupSpace, box: Box) => void;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi);
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The floor as a grid: click to place, drag to move, drag the corner to resize. */
export function FloorEditor(props: FloorEditorProps) {
  const { width, height, spaces, selected, tool, pending, onSelect, onPlace, onChange } = props;
  const t = useTranslations('booking.setup');
  const ref = useRef<HTMLDivElement>(null);
  const [cell, setCell] = useState(20);
  const [drag, setDrag] = useState<{
    id: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    from: Box;
    box: Box;
  } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setCell(el.clientWidth / width);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [width]);

  const boxOf = (s: SetupSpace): Box =>
    drag?.id === s.id ? drag.box : (pending[s.id] ?? { x: s.x, y: s.y, w: s.w, h: s.h });
  const clash = (id: string, box: Box) =>
    spaces.some((o) => o.id !== id && overlaps(box, boxOf(o)));

  const start = (event: React.PointerEvent, s: SetupSpace, mode: 'move' | 'resize') => {
    if (tool !== 'select') return;
    event.stopPropagation();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    onSelect(s.id);
    const from = boxOf(s);
    setDrag({ id: s.id, mode, startX: event.clientX, startY: event.clientY, from, box: from });
  };
  const move = (event: React.PointerEvent) => {
    if (!drag) return;
    const dx = Math.round((event.clientX - drag.startX) / cell);
    const dy = Math.round((event.clientY - drag.startY) / cell);
    const f = drag.from;
    const box =
      drag.mode === 'move'
        ? { ...f, x: clamp(f.x + dx, 0, width - f.w), y: clamp(f.y + dy, 0, height - f.h) }
        : { ...f, w: clamp(f.w + dx, 1, width - f.x), h: clamp(f.h + dy, 1, height - f.y) };
    if (
      box.x !== drag.box.x ||
      box.y !== drag.box.y ||
      box.w !== drag.box.w ||
      box.h !== drag.box.h
    ) {
      setDrag({ ...drag, box });
    }
  };
  const end = () => {
    if (!drag) return;
    const s = spaces.find((o) => o.id === drag.id);
    const { box, from } = drag;
    setDrag(null);
    const changed = box.x !== from.x || box.y !== from.y || box.w !== from.w || box.h !== from.h;
    if (s && changed && !clash(s.id, box)) onChange(s, box);
  };

  return (
    <div
      ref={ref}
      role="application"
      aria-label={t('canvas')}
      className={cn(
        'border-border relative w-full touch-none overflow-hidden rounded-xl border select-none',
        tool === 'select' ? 'cursor-default' : 'cursor-copy',
      )}
      style={{
        height: cell * height,
        backgroundColor: 'var(--color-background)',
        backgroundImage: 'radial-gradient(var(--color-border-strong) 1px, transparent 1px)',
        backgroundSize: `${cell}px ${cell}px`,
      }}
      onPointerDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (tool === 'select') {
          onSelect(null);
          return;
        }
        const box = event.currentTarget.getBoundingClientRect();
        onPlace(
          Math.floor((event.clientX - box.left) / cell),
          Math.floor((event.clientY - box.top) / cell),
        );
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={() => setDrag(null)}
    >
      {spaces.map((s) => {
        const b = boxOf(s);
        const isSel = selected === s.id;
        const bad = drag?.id === s.id && clash(s.id, b);
        const blocked = s.blocks.length > 0;
        return (
          <div
            key={s.id}
            role="button"
            tabIndex={0}
            aria-pressed={isSel}
            aria-label={`${s.kind === 'desk' ? t('desk') : t('room')} ${s.name}`}
            onPointerDown={(e) => start(e, s, 'move')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onSelect(s.id);
            }}
            className={cn(
              'absolute flex items-center justify-center overflow-hidden border text-center font-mono text-[11px] font-semibold',
              s.kind === 'room'
                ? 'items-start justify-start rounded-lg p-1.5 font-sans font-normal'
                : 'rounded-md',
              tool === 'select' && 'cursor-move',
              bad
                ? 'border-danger bg-danger/10 text-danger'
                : isSel
                  ? 'border-accent bg-accent-soft text-accent-soft-foreground border-2'
                  : blocked
                    ? 'border-border text-subtle bg-[repeating-linear-gradient(45deg,var(--color-surface-raised)_0_3px,transparent_3px_6px)]'
                    : s.kind === 'room'
                      ? 'border-border-strong text-muted bg-surface/60 border-dashed'
                      : 'border-border-strong bg-surface text-foreground',
            )}
            style={{ left: b.x * cell, top: b.y * cell, width: b.w * cell, height: b.h * cell }}
          >
            {s.kind === 'room' ? `${s.name} · ${s.capacity ?? 0}` : s.name}
            {isSel && tool === 'select' ? (
              <span
                aria-hidden
                onPointerDown={(e) => start(e, s, 'resize')}
                className="bg-accent absolute right-0 bottom-0 size-2.5 cursor-se-resize rounded-tl-sm"
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
