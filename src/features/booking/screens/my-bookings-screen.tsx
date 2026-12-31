'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Badge, Button, ConfirmDialog, EmptyState, Skeleton, toast } from '@kineticui/ui';
import { ArmchairIcon, CheckIcon, DoorOpenIcon, RepeatIcon } from '@kineticui/icons';
import Link from 'next/link';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { ROUTES } from '@/shared/constants/routes';
import { DATE_ONLY_TIME_ZONE, parseDateOnly, todayIn } from '@/shared/utils/date.utils';
import { useCancelBooking, useCheckIn, useMyBookings } from '../hooks/use-booking';
import type { MyBooking } from '../schemas/booking.schema';
import { minutesToTime } from '../utils/booking.utils';

export function MyBookingsScreen() {
  const t = useTranslations('booking.my');
  const tb = useTranslations('booking');
  const format = useFormatter();
  const query = useMyBookings();
  const checkIn = useCheckIn();
  const cancel = useCancelBooking();
  const today = todayIn(APP_TIME_ZONE);
  const all = query.data?.bookings ?? [];
  const live = (b: MyBooking) => b.status === 'booked' || b.status === 'checked_in';
  const now = all.filter((b) => b.day === today && live(b));
  const upcoming = all.filter((b) => b.day > today && live(b));
  const past = all.filter((b) => b.day < today || (b.day === today && !live(b)));
  const day = (d: string) =>
    format.dateTime(parseDateOnly(d), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const when = (b: MyBooking) =>
    b.kind === 'desk'
      ? tb(`parts.${b.part ?? 'day'}`)
      : `${minutesToTime(b.startsMin ?? 0)} – ${minutesToTime(b.endsMin ?? 0)}`;
  const repeats = (b: MyBooking) =>
    b.weekdays && b.weekdays.length > 0
      ? b.weekdays.map((d) => tb(`weekdays.${d}` as Parameters<typeof tb>[0])).join(', ')
      : null;

  const run = async (work: () => Promise<{ ok: boolean; code?: string }>, done: string) => {
    const result = await work();
    if (result.ok) {
      toast.success(done);
      return;
    }
    const key = `errors.${result.code}` as Parameters<typeof tb>[0];
    toast.error(tb.has(key) ? tb(key) : tb('errors.failed'));
  };

  const row = (b: MyBooking, showActions: boolean) => (
    <li
      key={b.id}
      className="border-border flex flex-wrap items-center gap-3.5 border-t px-1 py-3.5 first:border-t-0"
    >
      <span className="text-muted w-28 shrink-0 font-mono text-sm">{day(b.day)}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-medium">
          {b.kind === 'desk' ? t('desk', { name: b.space }) : `${b.title ?? ''} · ${b.space}`}
        </span>
        <span className="text-subtle text-xs">
          {b.office} · {b.floor} · {when(b)}
          {b.status === 'released' ? ` · ${t('released')}` : ''}
          {b.status === 'cancelled' ? ` · ${t('cancelled')}` : ''}
          {b.status === 'checked_in' && b.checkedInAt
            ? ` · ${t('checkedInAt', { time: format.dateTime(new Date(b.checkedInAt), { hour: 'numeric', minute: '2-digit', timeZone: APP_TIME_ZONE }) })}`
            : ''}
        </span>
      </span>
      {repeats(b) ? (
        <Badge variant="info" size="sm">
          <RepeatIcon size={11} aria-hidden /> {repeats(b)}
        </Badge>
      ) : null}
      {showActions ? (
        <div className="flex gap-1.5">
          <ConfirmDialog
            trigger={
              <Button size="sm" variant="ghost">
                {b.seriesId ? t('cancelOne') : t('cancel')}
              </Button>
            }
            title={t('cancelTitle', { day: day(b.day) })}
            description={t('cancelBody')}
            confirmLabel={t('cancelConfirm')}
            cancelLabel={t('keep')}
            onConfirm={() =>
              run(() => cancel.mutateAsync({ id: b.id, series: false }), t('cancelledToast'))
            }
          />
          {b.seriesId ? (
            <ConfirmDialog
              trigger={
                <Button size="sm" variant="ghost">
                  {t('cancelAll')}
                </Button>
              }
              title={t('cancelAllTitle')}
              description={t('cancelAllBody', { day: day(b.day) })}
              confirmLabel={t('cancelAllConfirm')}
              cancelLabel={t('keep')}
              tone="destructive"
              onConfirm={() =>
                run(() => cancel.mutateAsync({ id: b.id, series: true }), t('cancelledAllToast'))
              }
            />
          ) : null}
        </div>
      ) : null}
    </li>
  );

  return (
    <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        <Button asChild>
          <Link href={ROUTES.booking}>
            <ArmchairIcon size={15} aria-hidden /> {t('bookDesk')}
          </Link>
        </Button>
      </header>

      {query.isPending ? (
        <Skeleton className="h-[420px] rounded-2xl" />
      ) : all.length === 0 ? (
        <EmptyState icon={<ArmchairIcon />} title={t('empty')} description={t('emptyHint')} />
      ) : (
        <>
          {now.map((b) => (
            <section
              key={b.id}
              className="border-accent/40 bg-surface flex flex-wrap items-center gap-4 rounded-2xl border p-5"
            >
              <span className="bg-accent-soft text-accent-soft-foreground flex size-11 items-center justify-center rounded-xl">
                {b.kind === 'desk' ? (
                  <ArmchairIcon size={22} aria-hidden />
                ) : (
                  <DoorOpenIcon size={22} aria-hidden />
                )}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-display text-lg font-semibold">
                  {b.kind === 'desk'
                    ? t('today', { name: b.space, floor: b.floor, office: b.office })
                    : t('todayRoom', {
                        title: b.title ?? '',
                        name: b.space,
                        time: minutesToTime(b.startsMin ?? 0),
                      })}
                </span>
                {b.status === 'checked_in' ? (
                  <span className="text-success text-sm">{t('checkedIn')}</span>
                ) : (
                  <span className="text-warning text-sm">
                    {t('checkInBy', { time: b.deadline })}
                  </span>
                )}
              </span>
              {b.status === 'booked' ? (
                <Button
                  onClick={() => run(() => checkIn.mutateAsync(b.id), t('checkedInToast'))}
                  disabled={!b.canCheckIn || checkIn.isPending}
                >
                  <CheckIcon size={14} aria-hidden /> {t('checkIn')}
                </Button>
              ) : null}
            </section>
          ))}
          <section className="border-border bg-surface flex flex-col rounded-2xl border p-5">
            <h2 className="text-subtle mb-2 font-mono text-[10px] tracking-widest uppercase">
              {t('upcoming')}
            </h2>
            {upcoming.length === 0 ? (
              <p className="text-subtle text-sm">{t('nothingUpcoming')}</p>
            ) : (
              <ul>{upcoming.map((b) => row(b, true))}</ul>
            )}
          </section>
          {past.length > 0 ? (
            <section className="border-border bg-surface flex flex-col rounded-2xl border p-5 opacity-90">
              <h2 className="text-subtle mb-2 font-mono text-[10px] tracking-widest uppercase">
                {t('past')}
              </h2>
              <ul>{past.map((b) => row(b, false))}</ul>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
