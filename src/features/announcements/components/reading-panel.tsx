'use client';

import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { Button, ConfirmDialog, Progress, toast } from '@kineticui/ui';
import { CheckIcon, DownloadIcon, MegaphoneIcon, PencilIcon } from '@kineticui/icons';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { ROUTES } from '@/shared/constants/routes';
import { toCsv } from '@/shared/utils/csv.utils';
import {
  useConfirmAnnouncement,
  useDeleteAnnouncement,
  useWaitingPeople,
} from '../hooks/use-announcements';
import type { Announcement } from '../schemas/announcements.schema';

/** The open announcement: all of it, "Got it", and for HR who hasn't read or confirmed. */
export function ReadingPanel({ item, canManage }: { item: Announcement; canManage: boolean }) {
  const t = useTranslations('announcements');
  const format = useFormatter();
  const confirm = useConfirmAnnouncement();
  const remove = useDeleteAnnouncement();
  const sent = !item.draft && !item.scheduled;
  const waiting = useWaitingPeople(canManage && sent ? item.id : null);
  const toConfirm = item.forMe && item.needsAck && !item.confirmedAt && sent;
  const stats = item.stats;
  const done = stats ? (item.needsAck ? stats.confirmed : stats.opened) : 0;
  const pct = stats && stats.reach > 0 ? Math.round((100 * done) / stats.reach) : 0;

  const download = () => {
    const rows = [[t('csv.name'), t('csv.department'), t('csv.opened')]];
    for (const p of waiting.data?.people ?? []) {
      rows.push([p.name, p.department, p.opened ? t('csv.yes') : t('csv.no')]);
    }
    const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.title.slice(0, 40)} - waiting.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <aside className="border-border bg-surface sticky top-6 flex flex-col gap-4 rounded-2xl border p-5">
      <span className="text-subtle flex items-center gap-2 text-xs">
        <MegaphoneIcon size={16} className="text-accent" />
        {item.author} ·{' '}
        {format.dateTime(new Date(item.publishAt), {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          timeZone: APP_TIME_ZONE,
        })}
      </span>
      <h2 className="font-display text-xl font-semibold">{item.title}</h2>
      {item.body.trim() !== item.title.trim() ? (
        <p className="text-sm leading-relaxed whitespace-pre-line">{item.body}</p>
      ) : null}

      {toConfirm ? (
        <div className="border-warning/40 bg-warning/10 flex flex-col gap-2 rounded-xl border p-3">
          <span className="text-sm">{t('askedToConfirm')}</span>
          <Button
            disabled={confirm.isPending}
            onClick={async () => {
              const result = await confirm.mutateAsync(item.id);
              if (result.ok) toast.success(t('confirmedToast'));
              else toast.error(t('failed'));
            }}
          >
            <CheckIcon size={15} /> {t('gotIt')}
          </Button>
        </div>
      ) : null}
      {item.forMe && item.needsAck && item.confirmedAt ? (
        <span className="text-success text-sm">
          {t('youConfirmed', {
            on: format.dateTime(new Date(item.confirmedAt), {
              day: 'numeric',
              month: 'short',
              timeZone: APP_TIME_ZONE,
            }),
          })}
        </span>
      ) : null}

      {canManage ? (
        <div className="border-border flex flex-col gap-3 border-t pt-4">
          {stats && sent ? (
            <>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-2xl font-semibold">{pct}%</span>
                <span className="text-subtle text-xs">
                  {item.needsAck
                    ? t('stats.confirmedOpened', {
                        n: stats.confirmed,
                        of: stats.reach,
                        opened: stats.opened,
                      })
                    : t('stats.opened', { n: stats.opened, of: stats.reach })}
                </span>
              </div>
              <Progress value={pct} aria-label={t('progress')} />
              {(waiting.data?.people.length ?? 0) > 0 ? (
                <div className="flex flex-col gap-2">
                  <span className="text-subtle font-mono text-[10px] tracking-[0.1em] uppercase">
                    {item.needsAck
                      ? t('notConfirmed', { count: waiting.data?.people.length ?? 0 })
                      : t('notOpened', { count: waiting.data?.people.length ?? 0 })}
                  </span>
                  <ul className="flex max-h-56 flex-col gap-1.5 overflow-y-auto text-sm">
                    {waiting.data?.people.map((p) => (
                      <li key={p.id} className="flex items-center gap-2">
                        <Link
                          href={ROUTES.person(p.id)}
                          className="flex-1 truncate hover:underline"
                        >
                          {p.name}
                        </Link>
                        <span className="text-subtle text-xs">{p.department}</span>
                      </li>
                    ))}
                  </ul>
                  <Button variant="ghost" size="sm" className="self-start" onClick={download}>
                    <DownloadIcon size={14} /> {t('downloadList')}
                  </Button>
                </div>
              ) : null}
            </>
          ) : (
            <span className="text-subtle text-sm">{t('stats.notSent')}</span>
          )}
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={ROUTES.editAnnouncement(item.id)}>
                <PencilIcon size={14} /> {t('edit')}
              </Link>
            </Button>
            <ConfirmDialog
              tone="destructive"
              trigger={
                <Button variant="ghost" size="sm" className="text-danger">
                  {t('delete')}
                </Button>
              }
              title={t('deleteTitle')}
              description={t('deleteBody')}
              confirmLabel={t('delete')}
              onConfirm={async () => {
                const result = await remove.mutateAsync(item.id);
                if (result.ok) toast.success(t('deleted'));
                else toast.error(t('failed'));
              }}
            />
          </div>
        </div>
      ) : null}
    </aside>
  );
}
