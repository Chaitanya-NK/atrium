import type { ReportTeam } from '../schemas/helpdesk.schema';

export interface ReportTotals {
  opened: number;
  resolved: number;
  openNow: number;
  /** Weighted by how many each team resolved. */
  onTimePct: number | null;
  /** Weighted by how many ratings each team got, one decimal. */
  rating: number | null;
  ratings: number;
}

/** The numbers across every team in the report. */
export function reportTotals(teams: readonly ReportTeam[]): ReportTotals {
  const sum = (pick: (r: ReportTeam) => number) => teams.reduce((n, r) => n + pick(r), 0);
  const resolved = sum((r) => r.resolved);
  const ratings = sum((r) => r.ratings);
  const onTimeWeight = sum((r) => (r.onTimePct === null ? 0 : r.resolved));
  return {
    opened: sum((r) => r.opened),
    resolved,
    openNow: sum((r) => r.openNow),
    onTimePct:
      onTimeWeight === 0
        ? null
        : Math.round(sum((r) => (r.onTimePct ?? 0) * r.resolved) / onTimeWeight),
    rating:
      ratings === 0
        ? null
        : Math.round((sum((r) => (r.rating ?? 0) * r.ratings) / ratings) * 10) / 10,
    ratings,
  };
}
