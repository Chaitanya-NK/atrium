import { BuildingIcon, LaptopIcon, UsersIcon, WalletIcon } from '@kineticui/icons';
import type { KbSpace } from '../constants/knowledge.constants';

export const SPACE_ICON = {
  it: LaptopIcon,
  hr: UsersIcon,
  finance: WalletIcon,
  facilities: BuildingIcon,
} as const satisfies Record<KbSpace, unknown>;

/** Soft background and text colour for each space's tile. */
export const SPACE_TONE = {
  it: 'bg-info-soft text-info',
  hr: 'bg-accent-soft text-accent-soft-foreground',
  finance: 'bg-warning-soft text-warning',
  facilities: 'bg-success-soft text-success',
} as const satisfies Record<KbSpace, string>;
