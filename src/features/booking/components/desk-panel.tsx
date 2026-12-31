'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Button,
  Chip,
  ChipGroup,
  DatePicker,
  SegmentedControl,
  Switch,
  toast,
} from '@kineticui/ui';
import { CheckCircleIcon } from '@kineticui/icons';
import {
  addDaysToDateOnly,
  DATE_ONLY_TIME_ZONE,
  fromDateOnly,
  parseDateOnly,
  toDateOnly,
} from '@/shared/utils/date.utils';
import { SERIES_MAX_DAYS, WEEKDAYS, type DeskPart } from '../constants/booking.constants';
import { useBookDesk, useCancelBooking } from '../hooks/use-booking';
import type { Space } from '../schemas/booking.schema';
import { freeParts, isoWeekday } from '../utils/booking.utils';

interface DeskPanelProps {
  space: Space;
  day: string;
  today: string;
}

/** The chosen desk: what it has, and booking it (once or every week) or letting it go. */
export function DeskPanel({ space, day, today }: DeskPanelProps) {
  const t = useTranslations('booking.desk');
  const tb = useTranslations('booking');
  const format = useFormatter();
  const book = useBookDesk();
  const cancel = useCancelBooking();
  const parts = freeParts(space.bookings);
  const [part, setPart] = useState<DeskPart>(parts[0] ?? 'day');
  const [repeat, setRepeat] = useState(false);
  const [weekdays, setWeekdays] = useState<number[]>([Math.min(isoWeekday(day), 5)]);
  const [until, setUntil] = useState(addDaysToDateOnly(day, 27));
  const label = (d: string) =>
    format.dateTime(parseDateOnly(d), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const named = space.bookings.filter((b) => !b.mine && b.name);
  const chosenPart = parts.includes(part) ? part : (parts[0] ?? 'day');

  const submit = async () => {
    const result = await book.mutateAsync({
      spaceId: space.id,
      day,
      part: chosenPart,
      weekdays: repeat ? (weekdays as (1 | 2 | 3 | 4 | 5)[]) : null,
      until: repeat ? until : null,
    });
    if (!result.ok) {
      const key = `errors.${result.code}` as Parameters<typeof tb>[0];
      toast.error(tb.has(key) ? tb(key) : tb('errors.failed'));
      return;
    }
    const { booked, skipped } = result.data;
    toast.success(
      booked.length === 1 && skipped.length === 0
        ? t('booked', { desk: space.name, day: label(booked[0] ?? day) })
        : t('bookedMany', { count: booked.length, desk: space.name }),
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
  };

  const release = async () => {
    if (!space.myBookingId) return;
    const result = await cancel.mutateAsync({ id: space.myBookingId, series: false });
    if (result.ok) toast.success(t('cancelled'));
    else toast.error(tb('errors.failed'));
  };

  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
      <div className="flex items-baseline gap-2">
        <h2 className="font-display text-2xl font-semibold">{space.name}</h2>
        {space.area ? <span className="text-subtle text-sm">{space.area}</span> : null}
      </div>
      {space.features.length > 0 ? (
        <p className="text-muted text-sm">{space.features.join(' · ')}</p>
      ) : null}

      {space.state === 'mine' ? (
        <div className="flex flex-col gap-2.5">
          <p className="text-accent flex items-center gap-2 text-sm">
            <CheckCircleIcon size={16} aria-hidden />
            {t('yours', { day: label(day), part: tb(`parts.${space.myPart ?? 'day'}`) })}
          </p>
          <Button variant="outline" onClick={release} disabled={cancel.isPending}>
            {t('cancel')}
          </Button>
        </div>
      ) : space.state === 'free' || space.state === 'partly' ? (
        <div className="flex flex-col gap-3">
          {named.length > 0 ? (
            <p className="text-muted text-sm">
              {named.map((b) => `${b.name} (${tb(`parts.${b.part}`)})`).join(', ')}
            </p>
          ) : null}
          <SegmentedControl
            aria-label={t('when')}
            defaultValue={chosenPart}
            value={chosenPart}
            onValueChange={(v) => setPart(v as DeskPart)}
            options={(['day', 'am', 'pm'] as const)
              .filter((p) => parts.includes(p))
              .map((p) => ({ value: p, label: tb(`parts.${p}`) }))}
            className="whitespace-nowrap"
          />
          <Switch
            checked={repeat}
            onCheckedChange={setRepeat}
            label={t('repeat')}
            description={t('repeatHint')}
          />
          {repeat ? (
            <div className="flex flex-col gap-2.5">
              <ChipGroup
                aria-label={t('weekdays')}
                multiple
                value={weekdays.map(String)}
                onValueChange={(v) => setWeekdays(v.map(Number).sort())}
                className="flex-wrap"
              >
                {WEEKDAYS.map((d) => (
                  <Chip key={d} value={String(d)} size="sm">
                    {tb(`weekdays.${d}`)}
                  </Chip>
                ))}
              </ChipGroup>
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">{t('until')}</span>
                <DatePicker
                  value={fromDateOnly(until)}
                  onValueChange={(d) => setUntil(toDateOnly(d))}
                  disabled={(d) =>
                    toDateOnly(d) < day || toDateOnly(d) > addDaysToDateOnly(today, SERIES_MAX_DAYS)
                  }
                />
              </label>
            </div>
          ) : null}
          <Button onClick={submit} disabled={book.isPending || (repeat && weekdays.length === 0)}>
            {repeat
              ? t('bookRepeat', { desk: space.name })
              : t('book', { desk: space.name, day: label(day) })}
          </Button>
          <p className="text-subtle text-xs">
            {chosenPart === 'pm' ? t('checkInPm') : t('checkIn')}
          </p>
        </div>
      ) : (
        <p className="text-muted text-sm">
          {space.state === 'taken'
            ? named.length > 0
              ? t('takenBy', { names: named.map((b) => b.name).join(', ') })
              : t('taken')
            : space.state === 'team_only'
              ? t('teamOnly', { team: space.team ?? '' })
              : space.state === 'blocked'
                ? space.reason
                  ? t('blockedWhy', { reason: space.reason })
                  : t('blocked')
                : t(space.state)}
        </p>
      )}
    </section>
  );
}
