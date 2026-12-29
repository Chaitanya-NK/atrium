'use client';

import { useTranslations } from 'next-intl';
import { Badge, Button, ConfirmDialog, Skeleton, toast } from '@kineticui/ui';
import { PencilIcon } from '@kineticui/icons';
import Link from 'next/link';
import { PersonAvatar } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { usePendingPeople, useRemindPolicy, useRetirePolicy } from '../hooks/use-policies';
import { usePolicyDates } from '../hooks/use-policy-dates';
import type { AdminRow } from '../schemas/policies.schema';

/** HR's side panel for one policy: its actions, and who still has to confirm it. */
export function PolicyPanel({
  row,
  onNewVersion,
  onEdit,
}: {
  row: AdminRow;
  onNewVersion: () => void;
  onEdit: () => void;
}) {
  const t = useTranslations('policies.panel');
  const tc = useTranslations('policies.categories');
  const dates = usePolicyDates();
  const asks = row.needsAck && !row.retired;
  const pending = usePendingPeople(asks && row.confirmed < row.total ? row.id : null);
  const remind = useRemindPolicy();
  const retire = useRetirePolicy();
  const left = row.total - row.confirmed;

  async function sendReminder() {
    const result = await remind.mutateAsync({ policyId: row.id });
    if (result.ok) toast.success(t('reminded', { count: result.data.count }));
    else toast.error(t(`errors.${result.code}`));
  }

  async function setRetired(retired: boolean) {
    const result = await retire.mutateAsync({ policyId: row.id, retired });
    if (result.ok) toast.success(retired ? t('retiredDone') : t('restoredDone'));
    else toast.error(t(`errors.${result.code}`));
  }

  return (
    <aside className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
      <div className="flex flex-col gap-0.5">
        <span className="text-subtle font-mono text-xs">
          V{row.version} · {tc(row.category)}
        </span>
        <h2 className="font-display text-lg font-semibold">
          <Link href={ROUTES.policy(row.id)} className="hover:underline">
            {row.title}
          </Link>
        </h2>
        <span className="text-muted text-sm">
          {row.retired
            ? t('retiredSummary')
            : !row.needsAck
              ? t('reference')
              : row.confirmBy
                ? t('summaryBy', {
                    done: row.confirmed,
                    total: row.total,
                    version: row.version,
                    date: dates.day(row.confirmBy),
                  })
                : t('summary', { done: row.confirmed, total: row.total, version: row.version })}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {row.retired ? null : (
          <Button size="sm" variant="outline" onClick={onNewVersion}>
            {t('newVersion')}
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={onEdit}>
          <PencilIcon size={14} aria-hidden /> {t('edit')}
        </Button>
        {row.retired ? (
          <Button size="sm" variant="outline" onClick={() => setRetired(false)}>
            {t('restore')}
          </Button>
        ) : (
          <ConfirmDialog
            trigger={
              <Button size="sm" variant="ghost">
                {t('retire')}
              </Button>
            }
            title={t('retireTitle', { title: row.title })}
            description={t('retireBody')}
            confirmLabel={t('retireConfirm')}
            cancelLabel={t('cancel')}
            tone="destructive"
            onConfirm={() => setRetired(true)}
          />
        )}
      </div>

      {asks && left > 0 ? (
        <div className="border-border flex flex-col gap-2.5 border-t pt-3">
          <div className="flex items-center gap-2">
            <span className="flex-1 text-sm font-semibold">
              {t('stillToConfirm', { count: left })}
            </span>
            <Button size="sm" onClick={sendReminder} disabled={remind.isPending}>
              {remind.isPending ? t('reminding') : t('remind')}
            </Button>
          </div>
          {pending.isPending ? (
            <Skeleton className="h-40 rounded-xl" />
          ) : pending.isError ? (
            <p className="text-danger text-sm">{t('pendingError')}</p>
          ) : (
            <ul className="flex max-h-[420px] flex-col gap-2.5 overflow-y-auto">
              {pending.data.people.map((p) => (
                <li key={p.person.id} className="flex items-center gap-2.5 text-sm">
                  <PersonAvatar
                    id={p.person.id}
                    name={p.person.name}
                    photoVersion={p.person.photoVersion}
                    size="sm"
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate">{p.person.name}</span>
                    <span className="text-subtle truncate text-xs">{p.department}</span>
                  </span>
                  {p.joining ? (
                    <Badge variant="info" size="sm">
                      {t('joining')}
                    </Badge>
                  ) : p.status === 'notice_period' ? (
                    <Badge variant="warning" size="sm">
                      {t('onNotice')}
                    </Badge>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : asks ? (
        <p className="text-success border-border border-t pt-3 text-sm">{t('everyone')}</p>
      ) : null}
    </aside>
  );
}
