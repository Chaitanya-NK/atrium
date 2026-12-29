'use client';

import { useRouter } from 'next/navigation';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';
import { Button, NotificationCenter, toast, type AppNotification } from '@kineticui/ui';
import Link from 'next/link';
import { ROUTES } from '@/shared/constants/routes';
import { notificationsKeys } from '../constants/notifications.constants';
import { useBell, useDismiss, useMarkRead } from '../hooks/use-notifications';
import type { NotificationList } from '../schemas/notifications.schema';
import { bellChange } from '../utils/notifications.utils';
import { KindIcon } from './kind-icon';
import { NotificationText } from './notification-text';

/** The bell at the top of the sidebar: checks every minute, and when you come back to the tab. */
export function NotificationBell() {
  const t = useTranslations('notifications');
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const router = useRouter();
  const queryClient = useQueryClient();
  const bell = useBell();
  const markRead = useMarkRead();
  const dismiss = useDismiss();
  const items = bell.data?.items ?? [];

  const open = (id: string, read: boolean) => {
    if (!read) markRead.mutate({ ids: [id] });
  };

  const list: AppNotification[] = items.map((n) => ({
    id: n.id,
    read: n.read,
    icon: <KindIcon kind={n.kind} />,
    title: <NotificationText item={n} onOpen={() => open(n.id, n.read)} />,
    time: format.relativeTime(new Date(n.createdAt), now),
    category: n.needsAction ? t('needsYou') : t(`kinds.${n.kind}`),
    actions:
      n.needsAction && n.link ? (
        <Button asChild size="sm">
          <Link href={n.link} onClick={() => open(n.id, n.read)}>
            {t('review')}
          </Link>
        </Button>
      ) : undefined,
  }));

  const onChange = (next: AppNotification[]) => {
    const change = bellChange(items, next);
    if (change.kept.length > 0) toast.info(t('finishFirst'));
    // Show the change at once; the server's answer replaces it.
    const gone = new Set(change.dismissed);
    const readIds = change.read === null ? null : new Set(change.read);
    queryClient.setQueryData<NotificationList>(notificationsKeys.bell(), (old) =>
      old
        ? {
            ...old,
            items: old.items
              .filter((n) => !gone.has(n.id))
              .map((n) => (readIds === null || readIds.has(n.id) ? { ...n, read: true } : n)),
          }
        : old,
    );
    if (change.read === null || change.read.length > 0) markRead.mutate({ ids: change.read });
    if (change.dismissed.length > 0) dismiss.mutate({ ids: change.dismissed });
  };

  return (
    <NotificationCenter
      notifications={list}
      onChange={onChange}
      onOpenSettings={() => router.push(ROUTES.settings)}
    />
  );
}
