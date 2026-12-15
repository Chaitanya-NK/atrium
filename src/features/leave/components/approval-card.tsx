import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@kineticui/ui';
import { CheckIcon, XIcon } from '@kineticui/icons';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import type { Approval } from '../schemas/leave.schema';
import { PersonAvatar } from '@/features/people';

interface ApprovalCardProps {
  approval: Approval;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
}

export function ApprovalCard({ approval, busy, onApprove, onReject }: ApprovalCardProps) {
  const t = useTranslations('leave');
  const format = useFormatter();
  const dates = format.dateTimeRange(
    parseDateOnly(approval.startDate),
    parseDateOnly(approval.endDate),
    {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: DATE_ONLY_TIME_ZONE,
    },
  );

  return (
    <article className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <PersonAvatar id={approval.employeeId} name={approval.employeeName} />
        <div className="min-w-0">
          <p className="font-medium">
            {approval.employeeName}{' '}
            <span className="text-muted text-sm font-normal">· {approval.employeeTitle}</span>
          </p>
          <p className="mt-1 flex items-center gap-2 text-sm">
            <span className="size-2 rounded-full" style={{ backgroundColor: approval.typeColor }} />
            {approval.typeName} · {t('requests.days', { days: approval.days })} · {dates}
          </p>
          <p className="text-muted mt-1 text-sm">“{approval.reason}”</p>
          <p className="text-subtle mt-2 flex gap-3 text-xs">
            <span>
              {t('approvals.requested', {
                date: format.dateTime(approval.requestedAt, { dateStyle: 'medium' }),
              })}
            </span>
            {approval.balance !== null ? (
              <span>{t('approvals.balanceAfter', { days: approval.balance - approval.days })}</span>
            ) : null}
          </p>
        </div>
      </div>

      <div className="flex gap-2 sm:flex-col">
        <Button size="sm" onClick={onApprove} loading={busy}>
          <CheckIcon /> {t('approvals.approve')}
        </Button>
        <Button size="sm" variant="outline" onClick={onReject} disabled={busy}>
          <XIcon /> {t('approvals.reject')}
        </Button>
      </div>
    </article>
  );
}
