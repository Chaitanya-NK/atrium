import { describe, expect, it } from 'vitest';
import { LeaveRequestStatus, TeamRelation } from '../enums/leave.enums';
import type { TeamLeave, TeamMember } from '../schemas/team-calendar.schema';
import { daysOfMonth, leaveOn, teamCalendarStats } from './team-calendar.utils';

const leave = (start: string, end: string, status: TeamLeave['status']): TeamLeave => ({
  id: crypto.randomUUID(),
  start,
  end,
  status,
  type: 'casual',
  typeName: 'Casual leave',
  color: '#9aa6ff',
  days: 1,
});

const member = (name: string, leaves: TeamLeave[]): TeamMember => ({
  employeeId: crypto.randomUUID(),
  name,
  title: 'Engineer',
  relation: TeamRelation.Teammate,
  leaves,
});

describe('daysOfMonth', () => {
  it('lists every day with its weekday', () => {
    const days = daysOfMonth('2026-12');
    expect(days).toHaveLength(31);
    // 1 Dec 2026 is a Tuesday; 5 Dec a Saturday.
    expect(days[0]).toMatchObject({ date: '2026-12-01', weekday: 2, weekend: false });
    expect(days[4]).toMatchObject({ date: '2026-12-05', weekend: true });
  });
});

describe('leaveOn', () => {
  it('finds the leave covering a day, if any', () => {
    const m = member('Aman', [leave('2026-12-21', '2026-12-24', LeaveRequestStatus.Approved)]);
    expect(leaveOn(m, '2026-12-22')?.status).toBe(LeaveRequestStatus.Approved);
    expect(leaveOn(m, '2026-12-25')).toBeNull();
  });
});

describe('teamCalendarStats', () => {
  const team = [
    member('Aman', [leave('2026-12-21', '2026-12-24', LeaveRequestStatus.Approved)]),
    member('Divya', [
      leave('2026-12-24', '2026-12-24', LeaveRequestStatus.Approved),
      leave('2026-12-28', '2026-12-29', LeaveRequestStatus.Pending),
    ]),
    member('Tanvi', [leave('2026-12-17', '2026-12-17', LeaveRequestStatus.Pending)]),
  ];

  it('counts today, the peak working day and pending requests', () => {
    expect(teamCalendarStats(team, '2026-12', '2026-12-17', new Set())).toEqual({
      outToday: 0,
      pendingToday: 1,
      peak: { date: '2026-12-24', count: 2 },
      pendingRequests: 2,
    });
  });

  it('skips holidays for the peak, and has no "today" for another month', () => {
    const stats = teamCalendarStats(team, '2026-12', '2027-01-04', new Set(['2026-12-24']));
    expect(stats.peak).toEqual({ date: '2026-12-21', count: 1 });
    expect(stats.outToday).toBeNull();
  });
});
