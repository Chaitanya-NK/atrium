'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Button, DatePicker, Field, Input, Select, Switch, toast } from '@kineticui/ui';
import { CheckIcon, MonitorIcon, UsersIcon } from '@kineticui/icons';
import {
  addDaysToDateOnly,
  DATE_ONLY_TIME_ZONE,
  fromDateOnly,
  parseDateOnly,
  toDateOnly,
} from '@/shared/utils/date.utils';
import {
  ROOM_DAY_END,
  ROOM_DAY_START,
  ROOM_STEP,
  SERIES_MAX_DAYS,
} from '../constants/booking.constants';
import { useBookRoom, useCancelBooking, useCheckIn } from '../hooks/use-booking';
import type { Room, RoomBooking } from '../schemas/booking.schema';
import { isoWeekday, minutesToTime, overlapsAny, timeOptions } from '../utils/booking.utils';

interface RoomPanelProps {
  room: Room;
  day: string;
  today: string;
  /** Minutes from midnight now, when the day is today. */
  nowMinute: number | null;
  from: number;
  to: number;
  onTimes: (from: number, to: number) => void;
  /** One of the person's own bookings in this room, opened from the timeline. */
  booking: RoomBooking | null;
  onDone: () => void;
}

/** The chosen room and time: what it's for, repeating it, and booking it. */
export function RoomPanel(props: RoomPanelProps) {
  const { room, day, today, nowMinute, from, to, onTimes, booking, onDone } = props;
  const t = useTranslations('booking.rooms');
  const tb = useTranslations('booking');
  const format = useFormatter();
  const book = useBookRoom();
  const checkIn = useCheckIn();
  const cancel = useCancelBooking();
  const [title, setTitle] = useState('');
  const [repeat, setRepeat] = useState(false);
  const [until, setUntil] = useState(addDaysToDateOnly(day, 7 * 11));
  const label = (d: string) =>
    format.dateTime(parseDateOnly(d), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const weekday = format.dateTime(parseDateOnly(day), {
    weekday: 'long',
    timeZone: DATE_ONLY_TIME_ZONE,
  });
  const times = timeOptions(ROOM_DAY_START, ROOM_DAY_END, ROOM_STEP);
  const clash = overlapsAny(from, to, room.bookings);
  const past = nowMinute !== null && from < nowMinute;
  const weeks = repeat
    ? Math.floor((parseDateOnly(until).getTime() - parseDateOnly(day).getTime()) / 6048e5) + 1
    : 1;
  const errorOf = (code: string) => {
    const key = `errors.${code}` as Parameters<typeof tb>[0];
    return tb.has(key) ? tb(key) : tb('errors.failed');
  };

  const head = (
    <>
      <h2 className="font-display text-2xl font-semibold">{room.name}</h2>
      <p className="text-muted flex flex-wrap gap-x-3 gap-y-1 text-sm">
        <span className="flex items-center gap-1.5">
          <UsersIcon size={13} aria-hidden /> {t('people', { count: room.capacity ?? 0 })}
        </span>
        <span>{room.floor}</span>
        {room.features.length > 0 ? (
          <span className="flex items-center gap-1.5">
            <MonitorIcon size={13} aria-hidden /> {room.features.join(', ')}
          </span>
        ) : null}
      </p>
    </>
  );

  if (booking?.mine && booking.id) {
    const id = booking.id;
    const canCheckIn =
      !booking.checkedIn &&
      day === today &&
      nowMinute !== null &&
      nowMinute >= booking.from - 10 &&
      nowMinute < booking.from + 15;
    return (
      <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
        {head}
        <p className="text-sm font-medium">{booking.title}</p>
        <p className="text-muted text-sm">
          {label(day)} · {minutesToTime(booking.from)}–{minutesToTime(booking.to)}
          {booking.checkedIn ? ` · ${t('checkedIn')}` : ''}
        </p>
        {canCheckIn ? (
          <Button
            onClick={async () => {
              const r = await checkIn.mutateAsync(id);
              if (r.ok) toast.success(t('checkedInToast'));
              else toast.error(errorOf(r.code));
            }}
            disabled={checkIn.isPending}
          >
            <CheckIcon size={14} aria-hidden /> {t('checkIn')}
          </Button>
        ) : null}
        <Button
          variant="outline"
          onClick={async () => {
            const r = await cancel.mutateAsync({ id, series: false });
            if (r.ok) {
              toast.success(t('cancelled'));
              onDone();
            } else toast.error(errorOf(r.code));
          }}
          disabled={cancel.isPending}
        >
          {t('cancel')}
        </Button>
        <p className="text-subtle text-xs">{t('seriesHint')}</p>
      </section>
    );
  }

  const submit = async () => {
    const r = await book.mutateAsync({
      spaceId: room.id,
      day,
      from,
      to,
      title,
      until: repeat ? until : null,
    });
    if (!r.ok) {
      toast.error(errorOf(r.code));
      return;
    }
    const { booked, skipped } = r.data;
    toast.success(
      booked.length === 1
        ? t('booked1', { room: room.name, day: label(day) })
        : t('bookedMany', { room: room.name, count: booked.length }),
      skipped.length > 0
        ? {
            description: t('skipped', {
              days: skipped
                .map((s) => `${label(s.day)} (${tb(`why.${s.why}` as Parameters<typeof tb>[0])})`)
                .join(', '),
            }),
          }
        : undefined,
    );
    setTitle('');
    onDone();
  };

  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
      {head}
      <Field label={t('what')} htmlFor="room-title">
        <Input
          id="room-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          placeholder={t('whatPlaceholder')}
          autoComplete="off"
        />
      </Field>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label={t('from')}>
          <Select
            aria-label={t('from')}
            value={String(from)}
            onValueChange={(v) => {
              const f = Number(v);
              onTimes(f, Math.max(to, f + ROOM_STEP));
            }}
            options={times.slice(0, -1).map((m) => ({ value: String(m), label: minutesToTime(m) }))}
          />
        </Field>
        <Field label={t('to')}>
          <Select
            aria-label={t('to')}
            value={String(to)}
            onValueChange={(v) => onTimes(from, Number(v))}
            options={times
              .filter((m) => m > from)
              .map((m) => ({ value: String(m), label: minutesToTime(m) }))}
          />
        </Field>
      </div>
      <Switch
        checked={repeat}
        onCheckedChange={setRepeat}
        label={t('repeat', { weekday })}
        description={repeat ? t('repeatHint', { count: weeks }) : undefined}
      />
      {repeat ? (
        <Field label={t('until')}>
          <DatePicker
            aria-label={t('until')}
            value={fromDateOnly(until)}
            onValueChange={(d) => setUntil(toDateOnly(d))}
            disabled={(d) =>
              toDateOnly(d) < day ||
              toDateOnly(d) > addDaysToDateOnly(today, SERIES_MAX_DAYS) ||
              isoWeekday(toDateOnly(d)) !== isoWeekday(day)
            }
          />
        </Field>
      ) : null}
      {clash ? <p className="text-danger text-sm">{t('clash')}</p> : null}
      {past ? <p className="text-danger text-sm">{t('past')}</p> : null}
      <Button onClick={submit} disabled={book.isPending || clash || past || title.trim() === ''}>
        <CheckIcon size={14} aria-hidden /> {t('book', { room: room.name })}
      </Button>
      <p className="text-subtle text-xs">{t('checkInHint')}</p>
    </section>
  );
}
