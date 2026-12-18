import { describe, expect, it } from 'vitest';
import { NextLeaveStatus, TodayStatus } from '../enums/org.enums';
import type { TeamMemberRow } from '../schemas/org.schema';
import { teamStats } from './my-team.utils';

const member = (n: number, today: TodayStatus, nextStart: string | null): TeamMemberRow => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  name: `Person ${n}`,
  title: 'Engineer',
  photoVersion: null,
  managerId: null,
  managerName: null,
  depth: 1,
  onNotice: false,
  teamId: null,
  teamName: null,
  today: { status: today, label: null, until: today === TodayStatus.Leave ? '2026-12-21' : null },
  balances: null,
  nextLeave: nextStart
    ? {
        start: nextStart,
        end: nextStart,
        typeName: 'Casual leave',
        color: '#9aa6ff',
        status: NextLeaveStatus.Approved,
      }
    : null,
});

describe('teamStats', () => {
  const today = '2026-12-18';
  const members = [
    member(1, TodayStatus.Leave, null),
    member(2, TodayStatus.Working, '2026-12-24'),
    member(3, TodayStatus.Working, '2027-01-01'),
    member(4, TodayStatus.Working, '2027-01-02'),
    member(5, TodayStatus.Holiday, null),
  ];

  it('counts only people on leave as out today, not a holiday', () => {
    expect(teamStats(members, today, 14).out.map((m) => m.name)).toEqual(['Person 1']);
  });

  it('counts leave starting within the window, the last day included', () => {
    expect(teamStats(members, today, 14).awaySoon.map((m) => m.name)).toEqual([
      'Person 2',
      'Person 3',
    ]);
  });
});
