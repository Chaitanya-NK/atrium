import { LeaverItemState } from '../enums/assets.enums';
import type { LeaverItem } from '../schemas/assets.schema';

export interface LeaverProgress {
  total: number;
  /** Collected, or given up as not returned. */
  done: number;
  /** Still with them. */
  open: number;
  percent: number;
}

/** How far IT has got with someone's checklist. */
export function leaverProgress(items: readonly LeaverItem[]): LeaverProgress {
  const open = items.filter((i) => i.state === LeaverItemState.WithThem).length;
  const total = items.length;
  const done = total - open;
  return { total, done, open, percent: total === 0 ? 100 : Math.round((done / total) * 100) };
}
