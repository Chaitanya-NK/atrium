'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Button, DataList, EmptyState, Skeleton } from '@kineticui/ui';
import { LaptopIcon, PlusIcon } from '@kineticui/icons';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { AssetStatusBadge, KindIcon } from '../components/asset-badges';
import { MyRequests } from '../components/my-requests';
import { RequestDialog } from '../components/request-dialog';
import {
  AssetRequestKind,
  AssetRequestStatus,
  AssetStatus,
  WarrantyState,
} from '../enums/assets.enums';
import { useMyAssetRequests, useMyAssets } from '../hooks/use-assets';
import type { MyAsset } from '../schemas/assets.schema';
import { warrantyState } from '../utils/assets.utils';

/** What IT has given you. No cost and no IT notes here. */
export function MyAssetsScreen({ today }: { today: string }) {
  const t = useTranslations('assets.mine');
  const tk = useTranslations('assets.kind');
  const format = useFormatter();
  const mine = useMyAssets();
  const requests = useMyAssetRequests();
  const [asking, setAsking] = useState<'new' | MyAsset | null>(null);
  const reported = new Set(
    (requests.data?.requests ?? [])
      .filter((r) => r.kind === AssetRequestKind.Problem && r.status === AssetRequestStatus.Waiting)
      .map((r) => r.asset?.id),
  );

  const day = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        <Button onClick={() => setAsking('new')}>
          <PlusIcon size={16} aria-hidden /> {t('ask')}
        </Button>
      </header>

      {mine.isPending ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
      ) : mine.isError ? (
        <EmptyState icon={<LaptopIcon />} title={t('errorTitle')} description={t('errorBody')} />
      ) : mine.data.assets.length === 0 ? (
        <EmptyState icon={<LaptopIcon />} title={t('emptyTitle')} description={t('emptyBody')} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {mine.data.assets.map((a) => {
            const warranty = warrantyState(a.warrantyUntil, today);
            return (
              <li
                key={a.id}
                className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5"
              >
                <div className="flex items-start gap-3">
                  <KindIcon kind={a.kind} />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="font-semibold">{a.name}</span>
                    <span className="text-subtle text-xs">
                      {tk(a.kind)} · <span className="font-mono">{a.tag}</span>
                    </span>
                  </div>
                  {a.status !== AssetStatus.InUse ? (
                    <AssetStatusBadge status={a.status} />
                  ) : reported.has(a.id) ? (
                    <span className="text-subtle text-xs">{t('reported')}</span>
                  ) : (
                    <Button variant="outline" size="sm" onClick={() => setAsking(a)}>
                      {t('report')}
                    </Button>
                  )}
                </div>
                <DataList
                  labelWidth={96}
                  items={[
                    {
                      label: t('serial'),
                      value: a.serial ? <span className="font-mono text-xs">{a.serial}</span> : '—',
                    },
                    ...(a.specs ? [{ label: t('specs'), value: a.specs }] : []),
                    { label: t('since'), value: a.assignedOn ? day(a.assignedOn) : '—' },
                    ...(a.handedWith ? [{ label: t('handedWith'), value: a.handedWith }] : []),
                    {
                      label: t('warranty'),
                      value: !a.warrantyUntil
                        ? '—'
                        : warranty === WarrantyState.Ended
                          ? t('warrantyEnded', { date: day(a.warrantyUntil) })
                          : t('warrantyUntil', { date: day(a.warrantyUntil) }),
                    },
                  ]}
                />
              </li>
            );
          })}
        </ul>
      )}

      {requests.data ? <MyRequests requests={requests.data.requests} /> : null}

      <p className="text-subtle text-sm">{t('help')}</p>

      <RequestDialog
        key={asking === null ? 'closed' : asking === 'new' ? 'new' : asking.id}
        target={asking}
        onClose={() => setAsking(null)}
      />
    </div>
  );
}
