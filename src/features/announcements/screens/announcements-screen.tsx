'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button, Chip, ChipGroup, EmptyState, Skeleton } from '@kineticui/ui';
import { MegaphoneIcon, PlusIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { AnnouncementCard } from '../components/announcement-card';
import { ReadingPanel } from '../components/reading-panel';
import type { AnnouncementFilter } from '../constants/announcements.constants';
import { useAnnouncements, useOpenAnnouncement } from '../hooks/use-announcements';

const FILTERS: readonly AnnouncementFilter[] = ['current', 'confirm', 'unread', 'past'];

export function AnnouncementsScreen() {
  const t = useTranslations('announcements');
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [filter, setFilter] = useState<AnnouncementFilter>('current');
  const list = useAnnouncements(filter);
  const open = useOpenAnnouncement();
  const items = list.data?.announcements ?? [];
  const canManage = list.data?.canManage ?? false;
  const wanted = params.get('id');
  const selected = items.find((a) => a.id === wanted) ?? items[0] ?? null;
  const filters = canManage ? [...FILTERS, 'all' as const] : FILTERS;

  // Opening one counts as reading it.
  const selectedId = selected?.id;
  const unopened =
    selected && selected.forMe && !selected.openedAt && !selected.draft && !selected.scheduled;
  useEffect(() => {
    if (selectedId && unopened) open.mutate(selectedId);
    // Once per announcement shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, unopened]);

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        {canManage ? (
          <Button asChild>
            <Link href={ROUTES.newAnnouncement}>
              <PlusIcon size={15} /> {t('new')}
            </Link>
          </Button>
        ) : null}
      </header>

      <ChipGroup
        aria-label={t('filterLabel')}
        value={[filter]}
        onValueChange={([v]) => v && setFilter(v as AnnouncementFilter)}
        allowDeselect={false}
      >
        {filters.map((f) => (
          <Chip key={f} value={f} size="sm">
            {t(`filters.${f}`)}
          </Chip>
        ))}
      </ChipGroup>

      {list.isPending ? (
        <Skeleton className="h-[480px] rounded-2xl" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<MegaphoneIcon />}
          title={t('emptyTitle')}
          description={filter === 'current' ? t('emptyCurrent') : t('emptyFilter')}
        />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="flex flex-col gap-3">
            {items.map((item) => (
              <AnnouncementCard
                key={item.id}
                item={item}
                selected={item.id === selected?.id}
                onSelect={() => router.replace(`${pathname}?id=${item.id}`, { scroll: false })}
              />
            ))}
          </div>
          {selected ? <ReadingPanel item={selected} canManage={canManage} /> : null}
        </div>
      )}
    </div>
  );
}
