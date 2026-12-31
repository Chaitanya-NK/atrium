'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useNow, useTranslations } from 'next-intl';
import { Button, DatePicker, EmptyState, Select, Skeleton } from '@kineticui/ui';
import { ArmchairIcon, CalendarIcon, DoorOpenIcon } from '@kineticui/icons';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { ROUTES } from '@/shared/constants/routes';
import { addDaysToDateOnly, fromDateOnly, todayIn, toDateOnly } from '@/shared/utils/date.utils';
import { RoomPanel } from '../components/room-panel';
import { RoomTimeline, type RoomPick } from '../components/room-timeline';
import { BOOK_AHEAD_DAYS, ROOM_SIZES } from '../constants/booking.constants';
import { useOffices, useRooms } from '../hooks/use-booking';
import type { RoomBooking } from '../schemas/booking.schema';
import { isoWeekday, minuteOfDayIn, workdays } from '../utils/booking.utils';

export function RoomBookingScreen() {
  const t = useTranslations('booking.rooms');
  const now = useNow({ updateInterval: 60_000 });
  const today = todayIn(APP_TIME_ZONE);
  const offices = useOffices();
  const [officeId, setOfficeId] = useState<string | null>(null);
  const [day, setDay] = useState(workdays(today, 1)[0] ?? today);
  const [size, setSize] = useState('0');
  const [pick, setPick] = useState<RoomPick | null>(null);
  const [opened, setOpened] = useState<{ roomId: string; booking: RoomBooking } | null>(null);

  const list = offices.data?.offices ?? [];
  const office = list.find((o) => o.locationId === officeId) ?? list[0] ?? null;
  const rooms = useRooms(office?.locationId ?? null, day);
  const shown = (rooms.data?.rooms ?? []).filter((r) => (r.capacity ?? 0) >= Number(size));
  const nowMinute = day === today ? minuteOfDayIn(now, APP_TIME_ZONE) : null;
  const pickedRoom = shown.find((r) => r.id === (opened?.roomId ?? pick?.roomId)) ?? null;
  const reset = () => {
    setPick(null);
    setOpened(null);
  };

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        <Button asChild variant="outline">
          <Link href={ROUTES.booking}>
            <ArmchairIcon size={15} aria-hidden /> {t('desks')}
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={ROUTES.myBookings}>
            <CalendarIcon size={15} aria-hidden /> {t('mine')}
          </Link>
        </Button>
      </header>

      {offices.isPending ? (
        <Skeleton className="h-[420px] rounded-2xl" />
      ) : !office ? (
        <EmptyState icon={<DoorOpenIcon />} title={t('noRooms')} description={t('noRoomsHint')} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2.5">
            <Select
              aria-label={t('office')}
              value={office.locationId}
              onValueChange={(v) => {
                setOfficeId(v);
                reset();
              }}
              options={list.map((o) => ({ value: o.locationId, label: o.name }))}
              className="w-48"
            />
            <DatePicker
              aria-label={t('day')}
              value={fromDateOnly(day)}
              onValueChange={(d) => {
                setDay(toDateOnly(d));
                reset();
              }}
              disabled={(d) =>
                toDateOnly(d) < today ||
                toDateOnly(d) > addDaysToDateOnly(today, BOOK_AHEAD_DAYS) ||
                isoWeekday(toDateOnly(d)) > 5
              }
              className="w-52"
            />
            <Select
              aria-label={t('size')}
              value={size}
              onValueChange={(v) => {
                setSize(v);
                reset();
              }}
              options={ROOM_SIZES.map((n) => ({
                value: String(n),
                label: n === 0 ? t('anySize') : t('atLeast', { count: n }),
              }))}
              className="w-40"
            />
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            <section className="border-border bg-surface overflow-x-auto rounded-2xl border">
              {rooms.isPending ? (
                <Skeleton className="m-4 h-[320px] rounded-xl" />
              ) : shown.length === 0 ? (
                <p className="text-subtle p-6 text-sm">{t('noneFit')}</p>
              ) : (
                <RoomTimeline
                  rooms={shown}
                  pick={opened ? null : pick}
                  nowMinute={nowMinute}
                  onPick={(p) => {
                    setOpened(null);
                    setPick(p);
                  }}
                  onOpenBooking={(roomId, booking) => {
                    setPick(null);
                    setOpened({ roomId, booking });
                  }}
                />
              )}
            </section>
            <aside className="lg:sticky lg:top-5">
              {pickedRoom && (pick || opened) ? (
                <RoomPanel
                  key={`${pickedRoom.id}:${day}:${opened ? 'b' : 'p'}`}
                  room={pickedRoom}
                  day={day}
                  today={today}
                  nowMinute={nowMinute}
                  from={pick?.from ?? 0}
                  to={pick?.to ?? 0}
                  onTimes={(from, to) => pick && setPick({ ...pick, from, to })}
                  booking={opened?.booking ?? null}
                  onDone={reset}
                />
              ) : (
                <p className="border-border text-subtle rounded-2xl border border-dashed p-5 text-sm">
                  {t('pickHint')}
                </p>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
