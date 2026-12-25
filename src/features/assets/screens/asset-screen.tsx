'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { Badge, Button, DataList, EmptyState, Skeleton } from '@kineticui/ui';
import { ChevronLeftIcon, LaptopIcon, PencilIcon } from '@kineticui/icons';
import { PersonAvatar } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { ApiError } from '@/shared/lib/api-error';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { AssetFormDialog } from '../components/asset-form-dialog';
import { AssetHistory } from '../components/asset-history';
import { AssetStatusBadge, AssetTag } from '../components/asset-badges';
import type { AssetRef } from '../components/asset-ref';
import { AssignDialog } from '../components/assign-dialog';
import { StatusDialog } from '../components/status-dialog';
import { TakeBackDialog } from '../components/take-back-dialog';
import { STATUS_ACTIONS } from '../constants/assets.constants';
import { AssetStatus, AssetStatusAction, HolderState, WarrantyState } from '../enums/assets.enums';
import { useAsset } from '../hooks/use-assets';
import { daysBetween, warrantyState } from '../utils/assets.utils';

/** One asset: who has it, its story, its details, and IT's moves. */
export function AssetScreen({ assetId, today }: { assetId: string; today: string }) {
  const t = useTranslations('assets.page');
  const tk = useTranslations('assets.kind');
  const format = useFormatter();
  const asset = useAsset(assetId);
  const [editing, setEditing] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [takingBack, setTakingBack] = useState(false);
  const [action, setAction] = useState<AssetStatusAction | null>(null);

  const day = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  const back = (
    <Link
      href={ROUTES.assets}
      className="text-muted hover:text-foreground flex w-fit items-center gap-1 text-sm"
    >
      <ChevronLeftIcon size={15} aria-hidden /> {t('back')}
    </Link>
  );

  if (asset.isPending) {
    return (
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
        {back}
        <Skeleton className="h-16 w-96 rounded-xl" />
        <Skeleton className="h-[420px] rounded-2xl" />
      </div>
    );
  }
  if (asset.isError) {
    const missing = asset.error instanceof ApiError && asset.error.code === 'not_found';
    return (
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
        {back}
        <EmptyState
          icon={<LaptopIcon />}
          title={missing ? t('notFoundTitle') : t('errorTitle')}
          description={missing ? t('notFoundBody') : t('errorBody')}
        />
      </div>
    );
  }

  const data = asset.data;
  const ref: AssetRef = {
    id: data.id,
    tag: data.tag,
    name: data.name,
    holderName: data.holder?.name ?? null,
    assignedOn: data.assignedOn,
  };
  const warranty = warrantyState(data.warrantyUntil, today);
  const moves = data.canManage ? STATUS_ACTIONS[data.status] : [];
  // Retiring needs nobody's name on it.
  const shownMoves = moves.filter((m) => m !== AssetStatusAction.Retire || !data.holder);

  const warrantyValue = !data.warrantyUntil ? (
    t('noWarranty')
  ) : (
    <span>
      {t('warrantyUntil', { date: day(data.warrantyUntil) })}
      {warranty === WarrantyState.Ended ? (
        <span className="text-subtle"> · {t('warrantyEnded')}</span>
      ) : warranty === WarrantyState.EndsSoon ? (
        <span className="text-warning">
          {' '}
          · {t('daysLeft', { count: daysBetween(today, data.warrantyUntil) })}
        </span>
      ) : null}
    </span>
  );

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      {back}
      <header className="flex flex-wrap items-end gap-3">
        <div className="min-w-[280px] flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <AssetTag tag={data.tag} />
            <h1 className="font-display text-3xl font-semibold tracking-tight">{data.name}</h1>
            <AssetStatusBadge status={data.status} />
          </div>
          <p className="text-muted mt-2">
            {data.location
              ? t('kindAt', { kind: tk(data.kind), office: data.location })
              : tk(data.kind)}
          </p>
        </div>
        {data.canManage ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => setEditing(true)}>
              <PencilIcon size={15} aria-hidden /> {t('edit')}
            </Button>
            {shownMoves.map((m) => (
              <Button key={m} variant="outline" onClick={() => setAction(m)}>
                {t(`moves.${m}`)}
              </Button>
            ))}
            {data.status === AssetStatus.InStock ? (
              <Button onClick={() => setAssigning(true)}>{t('assign')}</Button>
            ) : data.holder ? (
              <Button onClick={() => setTakingBack(true)}>{t('takeBack')}</Button>
            ) : null}
          </div>
        ) : null}
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-4">
          <section
            aria-labelledby="asset-holder"
            className="border-border bg-surface flex flex-wrap items-center gap-4 rounded-2xl border p-5"
          >
            <h2 id="asset-holder" className="sr-only">
              {t('holder')}
            </h2>
            {data.holder ? (
              <>
                <PersonAvatar
                  id={data.holder.id}
                  name={data.holder.name}
                  photoVersion={data.holder.photoVersion}
                  size="lg"
                />
                <div className="flex min-w-[200px] flex-1 flex-col">
                  <span className="text-subtle text-xs">
                    {data.status === AssetStatus.InRepair ? t('repairFor') : t('with')}
                  </span>
                  <Link
                    href={ROUTES.person(data.holder.id)}
                    className="font-semibold hover:underline"
                  >
                    {data.holder.name}
                  </Link>
                  <span className="text-subtle text-xs">
                    {data.holder.title}
                    {data.assignedOn
                      ? ` · ${t('since', { date: day(data.assignedOn), years: Math.floor(daysBetween(data.assignedOn, today) / 365) })}`
                      : null}
                  </span>
                </div>
                {data.holderState === HolderState.Leaving ? (
                  <Badge variant="warning">{t('leaving')}</Badge>
                ) : data.holderState === HolderState.Left ? (
                  <Badge variant="danger">{t('left')}</Badge>
                ) : null}
                {data.handedWith ? (
                  <div className="flex flex-col items-end">
                    <span className="text-subtle text-xs">{t('handedWith')}</span>
                    <span className="text-sm">{data.handedWith}</span>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="text-muted text-sm">{t(`nobody.${data.status}`)}</p>
            )}
          </section>

          <section
            aria-labelledby="asset-history"
            className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5"
          >
            <h2 id="asset-history" className="font-semibold">
              {t('history')}
            </h2>
            <AssetHistory events={data.history} />
          </section>
        </div>

        <div className="flex flex-col gap-4">
          <section
            aria-labelledby="asset-details"
            className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5"
          >
            <h2 id="asset-details" className="font-semibold">
              {t('details')}
            </h2>
            <DataList
              labelWidth={104}
              items={[
                {
                  label: t('serial'),
                  value: data.serial ? (
                    <span className="font-mono text-xs">{data.serial}</span>
                  ) : (
                    '—'
                  ),
                },
                {
                  label: t('model'),
                  value: data.specs ? `${data.name} · ${data.specs}` : data.name,
                },
                {
                  label: t('bought'),
                  value: data.purchasedOn
                    ? data.seesCost && data.cost !== null
                      ? `${day(data.purchasedOn)} · ${format.number(data.cost, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })}`
                      : day(data.purchasedOn)
                    : '—',
                },
                { label: t('warranty'), value: warrantyValue },
                { label: t('office'), value: data.location ?? '—' },
                {
                  label: t('added'),
                  value: data.createdBy
                    ? t('addedValue', { name: data.createdBy, date: day(data.createdOn) })
                    : day(data.createdOn),
                },
              ]}
            />
          </section>

          {data.seesCost ? (
            <section
              aria-labelledby="asset-notes"
              className="border-border bg-surface flex flex-col gap-2 rounded-2xl border p-5"
            >
              <h2 id="asset-notes" className="font-semibold">
                {t('notes')}
              </h2>
              <p className="text-muted text-sm whitespace-pre-line">{data.notes ?? t('noNotes')}</p>
            </section>
          ) : null}

          <section
            aria-labelledby="asset-who"
            className="border-border bg-surface flex flex-col gap-2 rounded-2xl border p-5"
          >
            <h2 id="asset-who" className="font-semibold">
              {t('whoSees')}
            </h2>
            <p className="text-muted text-sm">{t('whoSeesBody')}</p>
          </section>
        </div>
      </div>

      {data.canManage ? (
        <>
          <AssetFormDialog
            key={editing ? 'edit-open' : 'edit-closed'}
            asset={data}
            today={today}
            open={editing}
            onOpenChange={setEditing}
          />
          <AssignDialog
            key={assigning ? 'assign-open' : 'assign-closed'}
            asset={assigning ? ref : null}
            today={today}
            onClose={() => setAssigning(false)}
          />
          <TakeBackDialog
            key={takingBack ? 'take-open' : 'take-closed'}
            asset={takingBack ? ref : null}
            today={today}
            onClose={() => setTakingBack(false)}
          />
          <StatusDialog
            key={`status-${action ?? 'closed'}`}
            asset={ref}
            action={action}
            today={today}
            onClose={() => setAction(null)}
          />
        </>
      ) : null}
    </div>
  );
}
