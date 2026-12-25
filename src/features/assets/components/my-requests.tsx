'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Badge, type BadgeProps, Button, ConfirmDialog, toast } from '@kineticui/ui';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { AssetRequestKind, AssetRequestStatus } from '../enums/assets.enums';
import { useCancelRequest } from '../hooks/use-assets';
import type { AssetRequest } from '../schemas/assets.schema';

const STATUS_VARIANT: Record<AssetRequestStatus, BadgeProps['variant']> = {
  [AssetRequestStatus.Waiting]: 'info',
  [AssetRequestStatus.Done]: 'success',
  [AssetRequestStatus.Declined]: 'neutral',
  [AssetRequestStatus.Cancelled]: 'neutral',
};

/** Your requests to IT: waiting ones can be taken back. */
export function MyRequests({ requests }: { requests: readonly AssetRequest[] }) {
  const t = useTranslations('assets.myRequests');
  const tk = useTranslations('assets.kind');
  const format = useFormatter();
  const cancel = useCancelRequest();

  const day = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  async function handleCancel(r: AssetRequest) {
    const result = await cancel.mutateAsync({ requestId: r.id });
    if (result.ok) toast.success(t('cancelled'));
    else toast.error(t('cancelFailed'));
  }

  return (
    <section
      aria-labelledby="my-requests"
      className="border-border bg-surface flex flex-col rounded-2xl border p-5"
    >
      <h2 id="my-requests" className="mb-2 font-semibold">
        {t('title')}
      </h2>
      {requests.length === 0 ? (
        <p className="text-muted text-sm">{t('none')}</p>
      ) : (
        <ul className="divide-border flex flex-col divide-y">
          {requests.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="flex min-w-[240px] flex-1 flex-col">
                <span className="text-sm font-medium">
                  {r.kind === AssetRequestKind.Problem && r.asset
                    ? t('problemWith', { tag: r.asset.tag, name: r.asset.name })
                    : `${r.assetKind ? tk(r.assetKind) : ''} · ${r.details}`}
                </span>
                <span className="text-subtle text-xs">
                  {r.status === AssetRequestStatus.Done
                    ? r.kind === AssetRequestKind.New && r.asset
                      ? t('given', { tag: r.asset.tag, name: r.decidedBy ?? '' })
                      : (r.decisionNote ?? t('handledBy', { name: r.decidedBy ?? '' }))
                    : r.status === AssetRequestStatus.Declined
                      ? t('declinedBecause', { reason: r.decisionNote ?? '' })
                      : r.kind === AssetRequestKind.Problem
                        ? `“${r.details}”`
                        : r.reason
                          ? `“${r.reason}”`
                          : null}
                </span>
              </div>
              <span className="text-subtle text-xs">
                {r.status === AssetRequestStatus.Waiting || !r.decidedOn
                  ? t('asked', { date: day(r.createdOn) })
                  : day(r.decidedOn)}
              </span>
              <Badge variant={STATUS_VARIANT[r.status]}>{t(`status.${r.status}`)}</Badge>
              {r.status === AssetRequestStatus.Waiting ? (
                <ConfirmDialog
                  trigger={
                    <Button variant="ghost" size="sm">
                      {t('cancel')}
                    </Button>
                  }
                  title={t('cancelTitle')}
                  description={t('cancelBody')}
                  confirmLabel={t('cancelConfirm')}
                  cancelLabel={t('keep')}
                  onConfirm={() => handleCancel(r)}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
