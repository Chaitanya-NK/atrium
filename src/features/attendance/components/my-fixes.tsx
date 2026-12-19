'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Badge, Button, toast } from '@kineticui/ui';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { FixStatus } from '../enums/attendance.enums';
import { useCancelFix, useMyFixes } from '../hooks/use-attendance';

const STATUS_VARIANT = {
  [FixStatus.Pending]: 'warning',
  [FixStatus.Approved]: 'success',
  [FixStatus.Rejected]: 'danger',
} as const;

/** Your recent fix requests; a pending one can be withdrawn. */
export function MyFixes() {
  const t = useTranslations('attendance.myFixes');
  const format = useFormatter();
  const fixes = useMyFixes();
  const cancel = useCancelFix();

  const day = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const time = (moment: string) =>
    format.dateTime(new Date(moment), {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: APP_TIME_ZONE,
    });

  async function handleCancel(fixId: string) {
    const result = await cancel.mutateAsync({ fixId });
    if (result.ok) toast.success(t('cancelled'));
    else toast.error(t(`errors.${result.code}`));
  }

  return (
    <section
      aria-label={t('title')}
      className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5"
    >
      <h2 className="text-sm font-medium">{t('title')}</h2>
      {!fixes.data || fixes.data.fixes.length === 0 ? (
        <p className="text-subtle text-sm">{fixes.isPending ? '…' : t('none')}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {fixes.data.fixes.map((f) => (
            <li key={f.id} className="flex flex-col gap-1 text-sm">
              <span className="flex items-center gap-2">
                <span className="flex-1">
                  {day(f.day)} · {time(f.clockIn)} – {time(f.clockOut)}
                </span>
                <Badge variant={STATUS_VARIANT[f.status]}>{t(`status.${f.status}`)}</Badge>
              </span>
              {f.status === FixStatus.Rejected && f.decisionNote ? (
                <span className="text-muted text-xs">
                  {t('rejectedBecause', { name: f.decidedBy ?? '', note: f.decisionNote })}
                </span>
              ) : null}
              {f.status === FixStatus.Pending ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="self-start"
                  loading={cancel.isPending && cancel.variables?.fixId === f.id}
                  onClick={() => void handleCancel(f.id)}
                >
                  {t('withdraw')}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
