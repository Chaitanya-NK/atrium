import { addDaysToDateOnly, monthRange, parseDateOnly } from '@/shared/utils/date.utils';
import { LeaveRequestStatus } from '../enums/leave.enums';
import type { TeamLeave, TeamMember } from '../schemas/team-calendar.schema';

export interface CalendarDay {
  /** 'YYYY-MM-DD' */
  date: string;
  day: number;
  /** 0 = Sunday … 6 = Saturday */
  weekday: number;
  weekend: boolean;
}

/** Every day of a 'YYYY-MM' month, in order. */
export function daysOfMonth(month: string): CalendarDay[] {
  const { from, days } = monthRange(month);
  return Array.from({ length: days }, (_, i) => {
    const date = addDaysToDateOnly(from, i);
    const weekday = parseDateOnly(date).getUTCDay();
    return { date, day: i + 1, weekday, weekend: weekday === 0 || weekday === 6 };
  });
}

/** The leave someone has on a day, approved first if two overlap (they can't, but be safe). */
export function leaveOn(member: TeamMember, date: string): TeamLeave | null {
  const covering = member.leaves.filter((l) => l.start <= date && l.end >= date);
  return covering.find((l) => l.status === LeaveRequestStatus.Approved) ?? covering[0] ?? null;
}

export interface TeamCalendarStats {
  /** People with approved leave today (null when today isn't in this month). */
  outToday: number | null;
  pendingToday: number | null;
  /** The working day with the most people on approved leave, if anyone is. */
  peak: { date: string; count: number } | null;
  pendingRequests: number;
}

/** The numbers on the cards above the grid. Weekends and holidays don't count as peaks. */
export function teamCalendarStats(
  members: TeamMember[],
  month: string,
  today: string,
  holidays: ReadonlySet<string>,
): TeamCalendarStats {
  const days = daysOfMonth(month);
  const inMonth = days.some((d) => d.date === today);
  const statusToday = members.map((m) => leaveOn(m, today)?.status);

  let peak: TeamCalendarStats['peak'] = null;
  for (const d of days) {
    if (d.weekend || holidays.has(d.date)) continue;
    const count = members.filter(
      (m) => leaveOn(m, d.date)?.status === LeaveRequestStatus.Approved,
    ).length;
    if (count > 0 && (!peak || count > peak.count)) peak = { date: d.date, count };
  }

  const { from, to } = monthRange(month);
  const pendingRequests = members
    .flatMap((m) => m.leaves)
    .filter(
      (l) => l.status === LeaveRequestStatus.Pending && l.start <= to && l.end >= from,
    ).length;

  return {
    outToday: inMonth ? statusToday.filter((s) => s === LeaveRequestStatus.Approved).length : null,
    pendingToday: inMonth
      ? statusToday.filter((s) => s === LeaveRequestStatus.Pending).length
      : null,
    peak,
    pendingRequests,
  };
}
