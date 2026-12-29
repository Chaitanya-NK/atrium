import { createElement } from 'react';
import {
  BellClockIcon,
  CheckCircleIcon,
  DoorOpenIcon,
  HeadsetIcon,
  InboxIcon,
  MegaphoneIcon,
  ShieldCheckIcon,
  SparkleIcon,
  UserPlusIcon,
  type IconComponent,
} from '@kineticui/icons';
import { cn } from '@kineticui/core';
import { NotificationKind } from '../enums/notifications.enums';

const ICONS: Record<NotificationKind, IconComponent> = {
  [NotificationKind.Approval]: CheckCircleIcon,
  [NotificationKind.Request]: InboxIcon,
  [NotificationKind.Helpdesk]: HeadsetIcon,
  [NotificationKind.Reminder]: BellClockIcon,
  [NotificationKind.People]: SparkleIcon,
  [NotificationKind.Onboarding]: UserPlusIcon,
  [NotificationKind.Leaving]: DoorOpenIcon,
  [NotificationKind.Company]: MegaphoneIcon,
  [NotificationKind.Security]: ShieldCheckIcon,
};

const TONES: Record<NotificationKind, string> = {
  [NotificationKind.Approval]: 'bg-accent-soft text-accent',
  [NotificationKind.Request]: 'bg-info/15 text-info',
  [NotificationKind.Helpdesk]: 'bg-info/15 text-info',
  [NotificationKind.Reminder]: 'bg-warning/15 text-warning',
  [NotificationKind.People]: 'bg-success/15 text-success',
  [NotificationKind.Onboarding]: 'bg-success/15 text-success',
  [NotificationKind.Leaving]: 'bg-surface-overlay text-muted',
  [NotificationKind.Company]: 'bg-accent-soft text-accent',
  [NotificationKind.Security]: 'bg-danger/15 text-danger',
};

/** A small coloured tile with the kind's icon. */
export function KindIcon({ kind, className }: { kind: NotificationKind; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-lg',
        TONES[kind],
        className,
      )}
    >
      {createElement(ICONS[kind], { size: 16 })}
    </span>
  );
}
