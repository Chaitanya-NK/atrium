'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { Badge, Button, EmptyState, Skeleton } from '@kineticui/ui';
import { InboxIcon } from '@kineticui/icons';
import { PersonAvatar } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import {
  AssetRequestKind,
  AssetRequestStatus,
  AssetStatus,
  RequestDecision,
} from '../enums/assets.enums';
import { useAssetRequests } from '../hooks/use-assets';
import type { AssetRequest, AssetSummary } from '../schemas/assets.schema';
import { DecideDialog } from './decide-dialog';

/** IT's Requests tab: what's waiting, oldest first, then what was answered lately. */
export function RequestsPanel({ assets }: { assets: readonly AssetSummary[] }) {
  const t = useTranslations('assets.requests');
  const format = useFormatter();
  const list = useAssetRequests(true);
  const [open, setOpen] = useState<{ request: AssetRequest; decision: RequestDecision } | null>(
    null,
  );

  const day = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  if (list.isPending) return <Skeleton className="h-72 rounded-2xl" />;
  if (list.isError) {
    return <EmptyState icon={<InboxIcon />} title={t('errorTitle')} description={t('errorBody')} />;
  }

  const waiting = list.data.requests.filter((r) => r.status === AssetRequestStatus.Waiting);
  const answered = list.data.requests.filter((r) => r.status !== AssetRequestStatus.Waiting);
  const stockOf = (r: AssetRequest) =>
    assets.filter((a) => a.status === AssetStatus.InStock && a.kind === r.assetKind);

  return (
    <div className="flex flex-col gap-5">
      {waiting.length === 0 ? (
        <EmptyState icon={<InboxIcon />} title={t('emptyTitle')} description={t('emptyBody')} />
      ) : (
        <ul className="flex flex-col gap-3">
          {waiting.map((r) => {
            const stock = r.kind === AssetRequestKind.New ? stockOf(r) : [];
            return (
              <li
                key={r.id}
                className="border-border bg-surface flex flex-wrap items-start gap-4 rounded-2xl border p-5"
              >
                {r.person ? (
                  <PersonAvatar
                    id={r.person.id}
                    name={r.person.name}
                    photoVersion={r.person.photoVersion}
                  />
                ) : null}
                <div className="flex min-w-[280px] flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {r.person ? (
                      <Link
                        href={ROUTES.person(r.person.id)}
                        className="font-semibold hover:underline"
                      >
                        {r.person.name}
                      </Link>
                    ) : null}
                    <span className="text-subtle text-xs">
                      {[r.location, t('asked', { date: day(r.createdOn) })]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                  <span className="text-sm">
                    {r.kind === AssetRequestKind.New && r.assetKind ? (
                      <Badge variant="info" className="mr-2">
                        {t(`wants.${r.assetKind}`)}
                      </Badge>
                    ) : r.asset ? (
                      <Badge variant="warning" className="mr-2">
                        {t('problem')}
                      </Badge>
                    ) : null}
                    {r.asset && r.kind === AssetRequestKind.Problem ? (
                      <Link href={ROUTES.asset(r.asset.id)} className="text-muted hover:underline">
                        <span className="text-accent font-mono text-xs">{r.asset.tag}</span>{' '}
                        {r.asset.name}
                      </Link>
                    ) : null}
                  </span>
                  <p className="mt-1">“{r.details}”</p>
                  {r.reason ? (
                    <p className="text-muted text-sm">{t('why', { reason: r.reason })}</p>
                  ) : null}
                  {r.kind === AssetRequestKind.New ? (
                    <p className="text-subtle text-xs">
                      {stock.length > 0 ? t('inStock', { count: stock.length }) : t('noneInStock')}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setOpen({ request: r, decision: RequestDecision.Decline })}
                  >
                    {t('decline')}
                  </Button>
                  {r.kind === AssetRequestKind.New ? (
                    <Button
                      size="sm"
                      onClick={() => setOpen({ request: r, decision: RequestDecision.Give })}
                    >
                      {t('give')}
                    </Button>
                  ) : (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setOpen({ request: r, decision: RequestDecision.Handled })}
                      >
                        {t('handled')}
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => setOpen({ request: r, decision: RequestDecision.Repair })}
                      >
                        {t('repair')}
                      </Button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {answered.length > 0 ? (
        <section className="border-border bg-surface flex flex-col rounded-2xl border p-5">
          <h2 className="mb-2 font-semibold">{t('answered')}</h2>
          <ul className="divide-border flex flex-col divide-y">
            {answered.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                <span className="min-w-[160px] font-medium">{r.person?.name}</span>
                <span className="text-muted min-w-[200px] flex-1">
                  {r.asset ? `${r.asset.tag} · ` : ''}
                  {r.details}
                  {r.decisionNote ? <span className="text-subtle"> · {r.decisionNote}</span> : null}
                </span>
                <span className="text-subtle text-xs">
                  {r.decidedOn
                    ? t('answeredBy', { name: r.decidedBy ?? '—', date: day(r.decidedOn) })
                    : null}
                </span>
                <Badge variant={r.status === AssetRequestStatus.Done ? 'success' : 'neutral'}>
                  {t(`status.${r.status}`)}
                </Badge>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {open ? (
        <DecideDialog
          key={`${open.request.id}-${open.decision}`}
          request={open.request}
          decision={open.decision}
          stock={stockOf(open.request)}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </div>
  );
}
