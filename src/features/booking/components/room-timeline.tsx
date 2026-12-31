'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { ROOM_DAY_END, ROOM_DAY_START, ROOM_STEP } from '../constants/booking.constants';
import type { Room, RoomBooking } from '../schemas/booking.schema';
import { minutesToTime, overlapsAny, slotFrom, snapMinute } from '../utils/booking.utils';

export interface RoomPick {
  roomId: string;
  from: number;
  to: number;
}

interface RoomTimelineProps {
  rooms: readonly Room[];
  pick: RoomPick | null;
  /** Minutes from midnight now, when the day is today: earlier times can't be picked. */
  nowMinute: number | null;
  onPick: (pick: RoomPick) => void;
  onOpenBooking: (roomId: string, booking: RoomBooking) => void;
}

const SPAN = ROOM_DAY_END - ROOM_DAY_START;
const HOURS = Array.from({ length: SPAN / 60 }, (_, i) => ROOM_DAY_START / 60 + i);
const at = (minute: number) => `${((minute - ROOM_DAY_START) / SPAN) * 100}%`;
const width = (from: number, to: number) => `${((to - from) / SPAN) * 100}%`;

/** Rooms down the side, the working day across: drag across a row to pick a time. */
export function RoomTimeline({ rooms, pick, nowMinute, onPick, onOpenBooking }: RoomTimelineProps) {
  const t = useTranslations('booking.rooms');
  const [drag, setDrag] = useState<{ roomId: string; start: number; end: number } | null>(null);
  const moved = useRef(false);

  const minuteAt = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - box.left) / box.width;
    return snapMinute(ROOM_DAY_START + ratio * SPAN, ROOM_DAY_START, ROOM_DAY_END, ROOM_STEP);
  };
  const earliest =
    nowMinute === null ? ROOM_DAY_START : Math.ceil(nowMinute / ROOM_STEP) * ROOM_STEP;

  const finish = (room: Room) => {
    if (!drag) return;
    const from = Math.min(drag.start, drag.end);
    const to = Math.max(drag.start, drag.end);
    setDrag(null);
    if (moved.current && to - from >= ROOM_STEP) {
      if (from >= earliest && !overlapsAny(from, to, room.bookings))
        onPick({ roomId: room.id, from, to });
      return;
    }
    const slot = slotFrom(Math.max(drag.start, earliest), room.bookings, ROOM_DAY_END);
    if (slot) onPick({ roomId: room.id, ...slot });
  };

  return (
    <div className="min-w-[720px]">
      <div className="border-border text-subtle flex border-b px-3.5 py-2.5 font-mono text-[11px]">
        <span className="w-44 flex-none">{t('room')}</span>
        <div className="flex flex-1">
          {HOURS.map((h) => (
            <span key={h} className="border-border/60 flex-1 border-l pl-1">
              {h}
            </span>
          ))}
        </div>
      </div>
      {rooms.map((room) => {
        const live = drag?.roomId === room.id ? drag : null;
        const liveFrom = live ? Math.min(live.start, live.end) : 0;
        const liveTo = live ? Math.max(live.start, live.end) : 0;
        const liveBad = live
          ? liveFrom < earliest || overlapsAny(liveFrom, liveTo, room.bookings)
          : false;
        return (
          <div
            key={room.id}
            className="border-border/60 flex items-center border-b px-3.5 py-3 last:border-b-0"
          >
            <span className="flex w-44 flex-none flex-col gap-0.5 pr-3">
              <span className="text-sm font-medium">{room.name}</span>
              <span className="text-subtle text-xs">
                {[
                  t('people', { count: room.capacity ?? 0 }),
                  room.floor,
                  ...room.features.slice(0, 2),
                ].join(' · ')}
              </span>
            </span>
            {room.reason ? (
              <div className="text-subtle flex h-10 flex-1 items-center rounded-md bg-[repeating-linear-gradient(45deg,var(--color-surface-raised)_0_3px,transparent_3px_6px)] px-3 text-xs">
                {room.reason === 'team_only'
                  ? t('teamOnly', { team: room.team ?? '' })
                  : t(`why.${room.reason}` as Parameters<typeof t>[0])}
              </div>
            ) : (
              <div
                role="presentation"
                data-room={room.name}
                className="relative h-10 flex-1 cursor-crosshair touch-none rounded-md bg-[repeating-linear-gradient(90deg,var(--color-border)_0_1px,transparent_1px_calc(100%/12))] select-none"
                onPointerDown={(event) => {
                  if ((event.target as HTMLElement).closest('[data-booking]')) return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  moved.current = false;
                  const m = minuteAt(event);
                  setDrag({ roomId: room.id, start: m, end: m });
                }}
                onPointerMove={(event) => {
                  if (!live) return;
                  const m = minuteAt(event);
                  if (m !== live.end) {
                    moved.current = true;
                    setDrag({ ...live, end: m });
                  }
                }}
                onPointerUp={() => finish(room)}
                onPointerCancel={() => setDrag(null)}
              >
                {nowMinute !== null && nowMinute > ROOM_DAY_START ? (
                  <span
                    aria-hidden
                    className="absolute inset-y-0 left-0 rounded-l-md bg-[repeating-linear-gradient(135deg,var(--color-surface-raised)_0_2px,transparent_2px_7px)] opacity-70"
                    style={{ width: width(ROOM_DAY_START, Math.min(nowMinute, ROOM_DAY_END)) }}
                  />
                ) : null}
                {room.bookings.map((b) => (
                  <button
                    key={`${b.from}-${b.to}`}
                    type="button"
                    data-booking
                    disabled={!b.mine}
                    onClick={() => onOpenBooking(room.id, b)}
                    title={`${minutesToTime(b.from)}–${minutesToTime(b.to)} ${b.title ?? ''}`}
                    className={cn(
                      'absolute inset-y-1 flex min-w-0 items-center rounded-md border px-1.5 text-left text-xs',
                      b.mine
                        ? 'bg-accent text-accent-foreground border-accent cursor-pointer font-medium'
                        : 'border-border-strong bg-surface-raised text-muted cursor-default',
                    )}
                    style={{ left: at(b.from), width: width(b.from, b.to) }}
                  >
                    <span className="truncate">
                      {b.title ?? (b.name ? t('bookedBy', { name: b.name }) : t('booked'))}
                    </span>
                  </button>
                ))}
                {live && liveTo > liveFrom ? (
                  <span
                    aria-hidden
                    className={cn(
                      'pointer-events-none absolute inset-y-1 rounded-md border border-dashed',
                      liveBad ? 'border-danger bg-danger/10' : 'border-accent bg-accent/15',
                    )}
                    style={{ left: at(liveFrom), width: width(liveFrom, liveTo) }}
                  />
                ) : pick?.roomId === room.id && !live ? (
                  <span
                    aria-hidden
                    className="border-accent bg-accent/15 text-accent pointer-events-none absolute inset-y-1 flex items-center overflow-hidden rounded-md border border-dashed px-1.5 text-xs font-medium whitespace-nowrap"
                    style={{ left: at(pick.from), width: width(pick.from, pick.to) }}
                  >
                    {minutesToTime(pick.from)}–{minutesToTime(pick.to)}
                  </span>
                ) : null}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
