import { useFormatter, useTranslations } from 'next-intl';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { LEAVE_STATUS_STYLES } from '../constants/leave.constants';
import type { LeaveRequest } from '../schemas/leave.schema';

interface LeaveRequestRowProps {
  request: LeaveRequest;
}

export function LeaveRequestRow({ request }: LeaveRequestRowProps) {
  const t = useTranslations('leave');
  const format = useFormatter();
  const dates = format.dateTimeRange(
    parseDateOnly(request.startDate),
    parseDateOnly(request.endDate),
    {
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    },
  );

  return (
    <li className="border-border flex items-center gap-4 border-b py-4 last:border-b-0">
      <span
        className="h-10 w-1 shrink-0 rounded-full"
        style={{ backgroundColor: request.typeColor }}
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">
          {request.typeName} · {t('requests.days', { days: request.days })}
        </p>
        <p className="text-muted truncate text-xs">
          {dates} · {request.reason}
        </p>
        {request.approverName ? (
          <p className="text-subtle text-xs">
            {t('requests.approver', { name: request.approverName })}
          </p>
        ) : null}
      </div>
      <span
        className={`rounded-full px-2.5 py-1 text-xs font-medium ${LEAVE_STATUS_STYLES[request.status]}`}
      >
        {t(`status.${request.status}`)}
      </span>
    </li>
  );
}
