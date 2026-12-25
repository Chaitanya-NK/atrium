'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { Badge, Button, EmptyState, Progress, Skeleton } from '@kineticui/ui';
import { CheckIcon, PrinterIcon, UserCheckIcon, XIcon } from '@kineticui/icons';
import { PersonAvatar } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { AssetCondition, LeaverItemState } from '../enums/assets.enums';
import { useLeavers } from '../hooks/use-assets';
import type { Leaver, LeaverItem } from '../schemas/assets.schema';
import { daysBetween } from '../utils/assets.utils';
import { leaverProgress } from '../utils/leaving.utils';
import type { AssetRef } from './asset-ref';
import { TakeBackDialog } from './take-back-dialog';

const ITEM_BADGE = {
  [LeaverItemState.WithThem]: 'warning',
  [LeaverItemState.Collected]: 'success',
  [LeaverItemState.NotReturned]: 'danger',
} as const;

/**
 * Everyone with a last day coming up, and anyone gone with something still out: what IT has
 * to collect, ticked off as it comes back. HR and the CEO see it without the buttons.
 */
export function LeavingPanel({ canManage, today }: { canManage: boolean; today: string }) {
  const t = useTranslations('assets.leaving');
  const format = useFormatter();
  const list = useLeavers(true);
  const [taking, setTaking] = useState<{ asset: AssetRef; condition: AssetCondition } | null>(null);

  const day = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  if (list.isPending) return <Skeleton className="h-72 rounded-2xl" />;
  if (list.isError) {
    return (
      <EmptyState icon={<UserCheckIcon />} title={t('errorTitle')} description={t('errorBody')} />
    );
  }
  if (list.data.leavers.length === 0) {
    return (
      <EmptyState icon={<UserCheckIcon />} title={t('emptyTitle')} description={t('emptyBody')} />
    );
  }

  const take = (leaver: Leaver, item: LeaverItem, condition: AssetCondition) =>
    setTaking({
      asset: {
        id: item.assetId,
        tag: item.tag,
        name: item.name,
        holderName: leaver.name,
        assignedOn: item.on,
      },
      condition,
    });

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted text-sm">{t('intro')}</p>
      {list.data.leavers.map((leaver) => {
        const progress = leaverProgress(leaver.items);
        const overdue =
          progress.open > 0 &&
          (leaver.exited || (leaver.lastWorkingDay !== null && leaver.lastWorkingDay < today));
        const left = leaver.lastWorkingDay ? daysBetween(today, leaver.lastWorkingDay) : null;
        return (
          <section
            key={leaver.employeeId}
            aria-label={leaver.name}
            className={`bg-surface flex flex-col gap-4 rounded-2xl border p-5 ${overdue ? 'border-danger/50' : 'border-border'}`}
          >
            <div className="flex flex-wrap items-center gap-4">
              <PersonAvatar
                id={leaver.employeeId}
                name={leaver.name}
                photoVersion={leaver.photoVersion}
              />
              <div className="flex min-w-[220px] flex-1 flex-col">
                <span className="flex flex-wrap items-center gap-2 font-semibold">
                  {leaver.name}
                  {overdue ? <Badge variant="danger">{t('overdue')}</Badge> : null}
                </span>
                <span className="text-subtle text-xs">
                  {[leaver.title, leaver.department, leaver.location].filter(Boolean).join(' · ')}
                </span>
              </div>
              {leaver.lastWorkingDay ? (
                <div className="flex flex-col items-end">
                  <span
                    className={`font-semibold ${overdue ? 'text-danger' : left !== null && left <= 7 ? 'text-warning' : ''}`}
                  >
                    {leaver.exited
                      ? t('leftOn', { date: day(leaver.lastWorkingDay) })
                      : t('lastDay', { date: day(leaver.lastWorkingDay) })}
                  </span>
                  <span className="text-subtle text-xs">
                    {leaver.exited || left === null
                      ? t('signInOff')
                      : left >= 0
                        ? t('inDays', { count: left })
                        : t('daysAgo', { count: -left })}
                  </span>
                </div>
              ) : null}
              {progress.total > 0 ? (
                <div className="flex w-40 flex-col gap-1">
                  <span className="text-subtle text-xs">
                    {t('progress', { done: progress.done, total: progress.total })}
                  </span>
                  <Progress
                    value={progress.percent}
                    aria-label={t('progressLabel', { name: leaver.name })}
                  />
                </div>
              ) : null}
              {progress.total > 0 ? (
                <Button variant="outline" size="sm" asChild>
                  <Link href={ROUTES.assetHandover(leaver.employeeId)} target="_blank">
                    <PrinterIcon size={14} aria-hidden /> {t('print')}
                  </Link>
                </Button>
              ) : null}
            </div>

            {leaver.items.length === 0 ? (
              <p className="text-muted text-sm">{t('nothing')}</p>
            ) : (
              <ul className="border-border divide-border flex flex-col divide-y rounded-xl border">
                {leaver.items.map((item) => (
                  <li key={item.assetId} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                    <span
                      aria-hidden
                      className={`flex size-5 items-center justify-center rounded-md ${
                        item.state === LeaverItemState.Collected
                          ? 'bg-success text-background'
                          : item.state === LeaverItemState.NotReturned
                            ? 'bg-danger text-background'
                            : 'border-border-strong border'
                      }`}
                    >
                      {item.state === LeaverItemState.Collected ? (
                        <CheckIcon size={13} />
                      ) : item.state === LeaverItemState.NotReturned ? (
                        <XIcon size={12} />
                      ) : null}
                    </span>
                    <Link
                      href={ROUTES.asset(item.assetId)}
                      className="text-accent w-16 font-mono text-xs font-semibold hover:underline"
                    >
                      {item.tag}
                    </Link>
                    <span className="flex min-w-[200px] flex-1 flex-col">
                      <span className="text-sm font-medium">{item.name}</span>
                      <span className="text-subtle text-xs">{itemDetail(item, t, day)}</span>
                    </span>
                    <Badge variant={ITEM_BADGE[item.state]}>{t(`state.${item.state}`)}</Badge>
                    {canManage && item.state === LeaverItemState.WithThem ? (
                      <span className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => take(leaver, item, AssetCondition.NotReturned)}
                        >
                          {t('notReturned')}
                        </Button>
                        <Button size="sm" onClick={() => take(leaver, item, AssetCondition.Good)}>
                          {t('collected')}
                        </Button>
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      {canManage ? (
        <TakeBackDialog
          key={taking ? `${taking.asset.id}-${taking.condition}` : 'closed'}
          asset={taking?.asset ?? null}
          initialCondition={taking?.condition}
          today={today}
          onClose={() => setTaking(null)}
        />
      ) : null}
    </div>
  );
}

function itemDetail(
  item: LeaverItem,
  t: ReturnType<typeof useTranslations<'assets.leaving'>>,
  day: (value: string) => string,
): string {
  if (item.state === LeaverItemState.WithThem) {
    return [item.on ? t('since', { date: day(item.on) }) : null, item.note]
      .filter(Boolean)
      .join(' · ');
  }
  if (item.state === LeaverItemState.NotReturned) {
    return [
      item.by && item.on ? t('markedBy', { name: item.by, date: day(item.on) }) : null,
      item.note,
    ]
      .filter(Boolean)
      .join(' · ');
  }
  return [
    item.by && item.on ? t('backBy', { name: item.by, date: day(item.on) }) : null,
    item.condition ? t(`condition.${item.condition}`) : null,
    item.note,
  ]
    .filter(Boolean)
    .join(' · ');
}
