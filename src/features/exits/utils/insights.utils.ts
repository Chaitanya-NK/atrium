/** Share of people who left out of everyone who was here: leavers plus today's headcount. */
export function leaveRate(left: number, headcount: number): number {
  const base = left + headcount;
  return base === 0 ? 0 : left / base;
}

/** Width of a 1–5 average as a share of the bar. */
export function ratingShare(value: number | null): number {
  return value === null ? 0 : Math.min(Math.max(value / 5, 0), 1);
}

/** Lower than 3 is a problem, 3 to 3.5 worth watching. */
export function ratingTone(value: number | null): 'danger' | 'warning' | 'success' | 'muted' {
  if (value === null) return 'muted';
  if (value < 3) return 'danger';
  if (value < 3.5) return 'warning';
  return 'success';
}
