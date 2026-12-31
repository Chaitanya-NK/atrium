'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { Button, EmptyState, SegmentedControl, Select, Skeleton } from '@kineticui/ui';
import { ArmchairIcon, CalendarIcon, DoorOpenIcon, SettingsIcon } from '@kineticui/icons';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { ROUTES } from '@/shared/constants/routes';
import { DATE_ONLY_TIME_ZONE, parseDateOnly, todayIn } from '@/shared/utils/date.utils';
import { DeskPanel } from '../components/desk-panel';
import { FloorPlan } from '../components/floor-plan';
import { WhosInCard } from '../components/whos-in-card';
import { DAY_STRIP } from '../constants/booking.constants';
import { useFloor, useOffices } from '../hooks/use-booking';
import type { Space } from '../schemas/booking.schema';
import { workdays } from '../utils/booking.utils';

type View = 'plan' | 'list';

export function DeskBookingScreen({ canManage }: { canManage: boolean }) {
  const t = useTranslations('booking');
  const format = useFormatter();
  const offices = useOffices();
  const today = todayIn(APP_TIME_ZONE);
  const days = workdays(today, DAY_STRIP);
  const [day, setDay] = useState(days[0] ?? today);
  const [officeId, setOfficeId] = useState<string | null>(null);
  const [floorId, setFloorId] = useState<string | null>(null);
  const [view, setView] = useState<View>('plan');
  const [selected, setSelected] = useState<string | null>(null);

  const list = offices.data?.offices ?? [];
  const office = list.find((o) => o.locationId === officeId) ?? list[0] ?? null;
  const floor = office?.floors.find((f) => f.id === floorId) ?? office?.floors[0] ?? null;
  const floorQuery = useFloor(floor?.id ?? null, day);
  const spaces = floorQuery.data?.spaces ?? [];
  const desks = spaces.filter((s) => s.kind === 'desk');
  const chosen =
    desks.find((s) => s.id === selected) ??
    desks.find((s) => s.state === 'mine') ??
    desks.find((s) => s.state === 'free') ??
    null;
  const dayLabel = (d: string, long = false) =>
    format.dateTime(parseDateOnly(d), {
      weekday: 'short',
      day: 'numeric',
      ...(long ? { month: 'short' } : {}),
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        {canManage ? (
          <Button asChild variant="ghost">
            <Link href={ROUTES.bookingSetup}>
              <SettingsIcon size={15} aria-hidden /> {t('setupButton')}
            </Link>
          </Button>
        ) : null}
        <Button asChild variant="outline">
          <Link href={ROUTES.rooms}>
            <DoorOpenIcon size={15} aria-hidden /> {t('roomsButton')}
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={ROUTES.myBookings}>
            <CalendarIcon size={15} aria-hidden /> {t('mine')}
          </Link>
        </Button>
      </header>

      {offices.isPending ? (
        <Skeleton className="h-[520px] rounded-2xl" />
      ) : !office || !floor ? (
        <EmptyState
          icon={<ArmchairIcon />}
          title={t('noOffices')}
          description={t('noOfficesHint')}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2.5">
            <Select
              aria-label={t('office')}
              value={office.locationId}
              onValueChange={(v) => {
                setOfficeId(v);
                setFloorId(null);
                setSelected(null);
              }}
              options={list.map((o) => ({ value: o.locationId, label: o.name }))}
              className="w-48"
            />
            <Select
              aria-label={t('floor')}
              value={floor.id}
              onValueChange={(v) => {
                setFloorId(v);
                setSelected(null);
              }}
              options={office.floors.map((f) => ({ value: f.id, label: f.name }))}
              className="w-36"
            />
            <SegmentedControl
              aria-label={t('day')}
              defaultValue={days[0] ?? today}
              value={day}
              onValueChange={setDay}
              options={days.map((d) => ({ value: d, label: dayLabel(d) }))}
              className="whitespace-nowrap"
            />
            <SegmentedControl
              aria-label={t('view')}
              defaultValue="plan"
              value={view}
              onValueChange={(v) => setView(v as View)}
              options={[
                { value: 'plan', label: t('views.plan') },
                { value: 'list', label: t('views.list') },
              ]}
              className="whitespace-nowrap"
            />
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            <section className="border-border bg-surface rounded-2xl border p-4">
              {floorQuery.isPending ? (
                <Skeleton className="h-[480px] rounded-xl" />
              ) : view === 'plan' ? (
                <FloorPlan
                  width={floor.width}
                  height={floor.height}
                  spaces={spaces}
                  selected={chosen?.id ?? null}
                  onSelect={setSelected}
                />
              ) : (
                <DeskList
                  desks={desks}
                  onPick={(id) => {
                    setSelected(id);
                    setView('plan');
                  }}
                />
              )}
            </section>
            <aside className="flex flex-col gap-4 lg:sticky lg:top-5">
              {chosen ? (
                <DeskPanel key={`${chosen.id}:${day}`} space={chosen} day={day} today={today} />
              ) : (
                <p className="text-subtle text-sm">{t('pickDesk')}</p>
              )}
              <WhosInCard locationId={office.locationId} day={day} dayLabel={dayLabel(day, true)} />
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

function DeskList({ desks, onPick }: { desks: readonly Space[]; onPick: (id: string) => void }) {
  const t = useTranslations('booking');
  return (
    <ul className="flex flex-col">
      {desks.map((d) => {
        const named = d.bookings.find((b) => b.mine || b.name);
        return (
          <li
            key={d.id}
            className="border-border flex items-center gap-3 border-t px-1 py-2.5 first:border-t-0"
          >
            <span className="w-14 font-mono text-sm font-semibold">{d.name}</span>
            <span className="text-muted flex-1 text-sm">
              {[d.area, ...d.features].filter(Boolean).join(' · ')}
            </span>
            <span
              className={
                d.state === 'free' || d.state === 'partly'
                  ? 'text-accent text-sm'
                  : 'text-muted text-sm'
              }
            >
              {d.state === 'mine'
                ? t('plan.you')
                : named?.name && d.state === 'taken'
                  ? named.name
                  : t(`plan.states.${d.state}`)}
            </span>
            <Button
              size="sm"
              variant={d.state === 'free' ? 'outline' : 'ghost'}
              onClick={() => onPick(d.id)}
            >
              {d.state === 'free' || d.state === 'partly' ? t('list.book') : t('list.view')}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
