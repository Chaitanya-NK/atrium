'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { Button, Chip, ChipGroup, EmptyState, Skeleton } from '@kineticui/ui';
import { BellIcon, SettingsIcon, XIcon } from '@kineticui/icons';
import { cn } from '@kineticui/core';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { ROUTES } from '@/shared/constants/routes';
import { todayIn } from '@/shared/utils/date.utils';
import { KindIcon } from '../components/kind-icon';
import { NotificationText } from '../components/notification-text';
import { NOTIFICATION_KINDS } from '../constants/notifications.constants';
import { NotificationFilter, NotificationKind } from '../enums/notifications.enums';
import {
  useDismiss,
  useMarkRead,
  useNotificationCounts,
  useNotificationPage,
} from '../hooks/use-notifications';
import type { Notification } from '../schemas/notifications.schema';
import { groupByDay } from '../utils/notifications.utils';

/** The page filters: what state it is in, or which kind. */
const FILTERS: readonly string[] = [
  NotificationFilter.All,
  NotificationFilter.Unread,
  NotificationFilter.Needs,
  ...NOTIFICATION_KINDS,
];

const dayKey = (n: Notification) => todayIn(APP_TIME_ZONE, new Date(n.createdAt));

/** Everything from the last 90 days, newest first, with filters. */
export function NotificationsScreen() {
  const t = useTranslations('notifications');
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const [filter, setFilter] = useState<string>(NotificationFilter.All);
  const page = useNotificationPage(filter);
  const counts = useNotificationCounts();
  const markRead = useMarkRead();
  const dismiss = useDismiss();
  const items = page.data?.pages.flatMap((p) => p.items) ?? [];
  const today = todayIn(APP_TIME_ZONE, now);
  const yesterday = todayIn(APP_TIME_ZONE, new Date(now.getTime() - 86_400_000));

  const dayLabel = (day: string) =>
    day === today
      ? t('today')
      : day === yesterday
        ? t('yesterday')
        : format.dateTime(new Date(`${day}T12:00:00Z`), {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            timeZone: 'UTC',
          });

  const chipLabel = (f: string) => {
    if (f === NotificationFilter.Unread && counts.data?.unread) {
      return t('filters.unreadCount', { count: counts.data.unread });
    }
    if (f === NotificationFilter.Needs && counts.data?.needs) {
      return t('filters.needsCount', { count: counts.data.needs });
    }
    return Object.values(NotificationKind).includes(f as NotificationKind)
      ? t(`kinds.${f as NotificationKind}`)
      : t(`filters.${f as NotificationFilter}`);
  };

  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        <Button
          variant="outline"
          disabled={!counts.data?.unread || markRead.isPending}
          onClick={() => markRead.mutate({ ids: null })}
        >
          {t('markAllRead')}
        </Button>
        <Button asChild variant="ghost">
          <Link href={ROUTES.settings}>
            <SettingsIcon size={16} />
            {t('choose')}
          </Link>
        </Button>
      </header>

      <ChipGroup
        aria-label={t('filterLabel')}
        value={[filter]}
        onValueChange={([v]) => v && setFilter(v)}
        allowDeselect={false}
        className="flex-wrap"
      >
        {FILTERS.map((f) => (
          <Chip key={f} value={f} size="sm">
            {chipLabel(f)}
          </Chip>
        ))}
      </ChipGroup>

      {page.isPending ? (
        <Skeleton className="h-[480px] rounded-2xl" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<BellIcon />}
          title={t('emptyTitle')}
          description={filter === NotificationFilter.All ? t('emptyAll') : t('emptyFilter')}
        />
      ) : (
        <div className="border-border bg-surface overflow-hidden rounded-2xl border">
          {groupByDay(items, dayKey).map((group) => (
            <section key={group.day}>
              <h2 className="text-subtle border-border border-b px-5 pt-4 pb-2 font-mono text-[10px] tracking-[0.1em] uppercase">
                {dayLabel(group.day)}
              </h2>
              <ul>
                {group.items.map((n) => (
                  <li
                    key={n.id}
                    className={cn(
                      'border-border/60 group relative flex items-start gap-3 border-b px-5 py-3.5 last:border-0',
                      !n.read && 'bg-accent-soft/25',
                    )}
                  >
                    <KindIcon kind={n.kind} />
                    <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
                      <div
                        className={cn('leading-snug', n.read ? 'text-muted' : 'text-foreground')}
                      >
                        <NotificationText
                          item={n}
                          onOpen={() => !n.read && markRead.mutate({ ids: [n.id] })}
                        />
                      </div>
                      <div className="text-subtle flex items-center gap-2 text-xs">
                        {format.dateTime(new Date(n.createdAt), {
                          hour: 'numeric',
                          minute: '2-digit',
                          timeZone: APP_TIME_ZONE,
                        })}
                        <span>· {n.needsAction ? t('needsYou') : t(`kinds.${n.kind}`)}</span>
                        {!n.read ? (
                          <button
                            type="button"
                            className="text-accent ms-1 hover:underline"
                            onClick={() => markRead.mutate({ ids: [n.id] })}
                          >
                            {t('markRead')}
                          </button>
                        ) : null}
                      </div>
                      {n.needsAction && n.link ? (
                        <div className="mt-1">
                          <Button asChild size="sm">
                            <Link href={n.link}>{t('review')}</Link>
                          </Button>
                        </div>
                      ) : null}
                    </div>
                    {!n.read ? (
                      <span
                        className="bg-accent mt-1.5 size-2 shrink-0 rounded-full"
                        aria-label={t('unread')}
                      />
                    ) : null}
                    {n.needsAction ? (
                      <span className="size-7 shrink-0" />
                    ) : (
                      <button
                        type="button"
                        aria-label={t('dismiss')}
                        onClick={() => dismiss.mutate({ ids: [n.id] })}
                        className="text-subtle hover:bg-surface-raised hover:text-foreground flex size-7 shrink-0 items-center justify-center rounded-md opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
                      >
                        <XIcon size={14} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {page.hasNextPage ? (
        <Button
          variant="outline"
          className="self-center"
          disabled={page.isFetchingNextPage}
          onClick={() => void page.fetchNextPage()}
        >
          {t('loadMore')}
        </Button>
      ) : null}
    </div>
  );
}
