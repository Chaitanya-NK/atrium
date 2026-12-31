'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button, EmptyState, SegmentedControl, Skeleton } from '@kineticui/ui';
import { CalendarStarIcon, PlusIcon } from '@kineticui/icons';
import { EventCard } from '../components/event-card';
import { EventPanel } from '../components/event-panel';
import type { EventWhen } from '../constants/events.constants';
import { useEvents } from '../hooks/use-events';

export function EventsScreen() {
  const t = useTranslations('events');
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [when, setWhen] = useState<EventWhen>('upcoming');
  const list = useEvents(when);
  const items = list.data?.events ?? [];
  const canManage = list.data?.canManage ?? false;
  const selected = items.find((e) => e.id === params.get('id')) ?? items[0] ?? null;
  const past = when === 'past';

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        <SegmentedControl
          aria-label={t('show')}
          defaultValue="upcoming"
          value={when}
          onValueChange={(v) => setWhen(v as EventWhen)}
          options={[
            { value: 'upcoming', label: t('upcoming') },
            { value: 'past', label: t('past') },
          ]}
          className="whitespace-nowrap"
        />
        {canManage ? (
          <Button asChild>
            <Link href="/events/new">
              <PlusIcon size={15} /> {t('new')}
            </Link>
          </Button>
        ) : null}
      </header>
      {list.isPending ? (
        <Skeleton className="h-[420px] rounded-2xl" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CalendarStarIcon />}
          title={past ? t('emptyPast') : t('emptyTitle')}
          description={past ? undefined : t('emptyHint')}
        />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className="flex flex-col gap-3">
            {items.map((e) => (
              <EventCard
                key={e.id}
                item={e}
                past={past}
                selected={e.id === selected?.id}
                onSelect={() => router.replace(`${pathname}?id=${e.id}`, { scroll: false })}
              />
            ))}
          </div>
          {selected ? (
            <EventPanel key={selected.id} item={selected} canManage={canManage} past={past} />
          ) : null}
        </div>
      )}
    </div>
  );
}
