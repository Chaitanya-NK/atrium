'use client';

import { useTranslations } from 'next-intl';
import { Badge, type BadgeProps } from '@kineticui/ui';
import {
  KeyIcon,
  LaptopIcon,
  MonitorIcon,
  SmartphoneIcon,
  CardIcon,
  type IconComponent,
} from '@kineticui/icons';
import { AssetKind, AssetStatus } from '../enums/assets.enums';

const STATUS_VARIANT: Record<AssetStatus, BadgeProps['variant']> = {
  [AssetStatus.InUse]: 'soft',
  [AssetStatus.InStock]: 'info',
  [AssetStatus.InRepair]: 'warning',
  [AssetStatus.Retired]: 'neutral',
  [AssetStatus.Lost]: 'danger',
};

export const KIND_ICON: Record<AssetKind, IconComponent> = {
  [AssetKind.Laptop]: LaptopIcon,
  [AssetKind.Phone]: SmartphoneIcon,
  [AssetKind.Accessory]: MonitorIcon,
  [AssetKind.AccessCard]: CardIcon,
  [AssetKind.Key]: KeyIcon,
};

export function AssetStatusBadge({ status }: { status: AssetStatus }) {
  const t = useTranslations('assets.status');
  return <Badge variant={STATUS_VARIANT[status]}>{t(status)}</Badge>;
}

/** The sticker tag, like LT-014, in its little box. */
export function AssetTag({ tag }: { tag: string }) {
  return (
    <span className="bg-surface-raised text-accent shrink-0 rounded-lg px-2 py-1.5 font-mono text-xs font-semibold">
      {tag}
    </span>
  );
}

/** The kind's icon in a rounded square, for cards. */
export function KindIcon({ kind }: { kind: AssetKind }) {
  const Icon = KIND_ICON[kind];
  return (
    <span className="bg-surface-raised text-muted flex size-10 shrink-0 items-center justify-center rounded-xl">
      <Icon size={18} aria-hidden />
    </span>
  );
}
