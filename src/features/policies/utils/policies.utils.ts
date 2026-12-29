import { PolicyState } from '../enums/policies.enums';
import type { PolicySummary } from '../schemas/policies.schema';

/** Due first (soonest date first), then the rest by title. */
export function sortPolicies(policies: readonly PolicySummary[]): PolicySummary[] {
  return [...policies].sort((a, b) => {
    const da = a.state === PolicyState.Due ? 0 : 1;
    const db = b.state === PolicyState.Due ? 0 : 1;
    if (da !== db) return da - db;
    if (da === 0 && a.confirmBy !== b.confirmBy) {
      if (!a.confirmBy) return 1;
      if (!b.confirmBy) return -1;
      return a.confirmBy < b.confirmBy ? -1 : 1;
    }
    if (a.retired !== b.retired) return a.retired ? 1 : -1;
    return a.title.localeCompare(b.title);
  });
}

export function percent(done: number, total: number): number {
  return total === 0 ? 0 : Math.round((done / total) * 100);
}
