'use client';

import { useTranslations } from 'next-intl';
import { Badge, type BadgeProps } from '@kineticui/ui';
import {
  BuildingIcon,
  LaptopIcon,
  ReceiptIcon,
  UsersIcon,
  type IconComponent,
} from '@kineticui/icons';
import { TicketPriority, TicketStatus, TicketTeam } from '../enums/helpdesk.enums';

const STATUS_VARIANT: Record<TicketStatus, BadgeProps['variant']> = {
  [TicketStatus.Open]: 'info',
  [TicketStatus.InProgress]: 'soft',
  [TicketStatus.Waiting]: 'warning',
  [TicketStatus.Resolved]: 'success',
  [TicketStatus.Closed]: 'neutral',
};

const PRIORITY_DOT: Record<TicketPriority, string> = {
  [TicketPriority.Urgent]: 'bg-danger',
  [TicketPriority.High]: 'bg-warning',
  [TicketPriority.Normal]: 'bg-info',
  [TicketPriority.Low]: 'bg-border-strong',
};

export const TEAM_ICON: Record<TicketTeam, IconComponent> = {
  [TicketTeam.It]: LaptopIcon,
  [TicketTeam.Hr]: UsersIcon,
  [TicketTeam.Finance]: ReceiptIcon,
  [TicketTeam.Facilities]: BuildingIcon,
};

/** waitingOnYou: on the person's own list, Waiting reads "Waiting on you". */
export function TicketStatusBadge({
  status,
  waitingOnYou = false,
}: {
  status: TicketStatus;
  waitingOnYou?: boolean;
}) {
  const t = useTranslations('helpdesk.status');
  return (
    <Badge variant={STATUS_VARIANT[status]}>
      {status === TicketStatus.Waiting && waitingOnYou ? t('waitingOnYou') : t(status)}
    </Badge>
  );
}

export function PriorityLabel({ priority }: { priority: TicketPriority }) {
  const t = useTranslations('helpdesk.priority');
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <span aria-hidden className={`size-2 rounded-full ${PRIORITY_DOT[priority]}`} />
      {t(priority)}
    </span>
  );
}

/** The reference, like IT-218, in its little box. */
export function TicketRef({ value }: { value: string }) {
  return (
    <span className="bg-surface-raised text-accent shrink-0 rounded-lg px-2 py-1.5 font-mono text-xs font-semibold">
      {value}
    </span>
  );
}
