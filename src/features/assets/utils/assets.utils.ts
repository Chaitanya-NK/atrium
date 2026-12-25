import { addDaysToDateOnly } from '@/shared/utils/date.utils';
import { WARRANTY_SOON_DAYS } from '../constants/assets.constants';
import { AssetKind, AssetStatus, WarrantyState } from '../enums/assets.enums';
import type { AssetSummary } from '../schemas/assets.schema';

/** Ended, ending within WARRANTY_SOON_DAYS, fine, or no warranty on record. */
export function warrantyState(until: string | null, today: string): WarrantyState {
  if (!until) return WarrantyState.None;
  if (until < today) return WarrantyState.Ended;
  if (until <= addDaysToDateOnly(today, WARRANTY_SOON_DAYS)) return WarrantyState.EndsSoon;
  return WarrantyState.Ok;
}

/** Whole days from one date-only string to another (negative when to is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** Retired and lost assets no longer count for warranty warnings. */
const STILL_OURS: readonly AssetStatus[] = [
  AssetStatus.InUse,
  AssetStatus.InStock,
  AssetStatus.InRepair,
];

export interface AssetTotals {
  inUse: number;
  /** How many people have the in-use assets. */
  people: number;
  inStock: number;
  inRepair: number;
  warrantySoon: number;
}

export function assetTotals(assets: readonly AssetSummary[], today: string): AssetTotals {
  const inUse = assets.filter((a) => a.status === AssetStatus.InUse);
  return {
    inUse: inUse.length,
    people: new Set(inUse.map((a) => a.holder?.id)).size,
    inStock: assets.filter((a) => a.status === AssetStatus.InStock).length,
    inRepair: assets.filter((a) => a.status === AssetStatus.InRepair).length,
    warrantySoon: assets.filter(
      (a) =>
        STILL_OURS.includes(a.status) &&
        warrantyState(a.warrantyUntil, today) === WarrantyState.EndsSoon,
    ).length,
  };
}

/** How many of each kind, for the chips. */
export function kindCounts(assets: readonly AssetSummary[]): Record<AssetKind, number> {
  const counts = Object.fromEntries(Object.values(AssetKind).map((k) => [k, 0])) as Record<
    AssetKind,
    number
  >;
  for (const a of assets) counts[a.kind] += 1;
  return counts;
}

/** Tag, serial, model, specs or the person who has it, ignoring case. */
export function matchesSearch(asset: AssetSummary, search: string): boolean {
  const needle = search.trim().toLowerCase();
  if (!needle) return true;
  return [asset.tag, asset.serial, asset.name, asset.specs, asset.holder?.name]
    .filter((v): v is string => Boolean(v))
    .some((v) => v.toLowerCase().includes(needle));
}
