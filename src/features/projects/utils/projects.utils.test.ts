import { describe, expect, it } from 'vitest';
import {
  MilestoneStatus,
  ProjectHealth,
  ProjectsFilter,
  ProjectStatus,
} from '../enums/projects.enums';
import type {
  AllocationRow,
  Milestone,
  PersonProject,
  ProjectSummary,
} from '../schemas/projects.schema';
import {
  daysBetween,
  filterCounts,
  fullTimeEquivalent,
  matchesFilter,
  milestonePercent,
  nextMilestone,
  allocationColumns,
  allocationStats,
  fitDayWidth,
  splitProjects,
  weekOf,
  weekTone,
  timelineBars,
  timelineColor,
  timelineDays,
  weekWith,
} from './projects.utils';

const project = (status: ProjectStatus, extra: Partial<ProjectSummary> = {}): ProjectSummary => ({
  id: '00000000-0000-4000-8000-000000000001',
  code: 'NVA',
  name: 'Nova',
  description: null,
  client: null,
  billable: false,
  status,
  health: ProjectHealth.OnTrack,
  lead: null,
  startDate: '2026-10-01',
  endDate: '2027-03-12',
  milestonesDone: 0,
  milestonesTotal: 0,
  memberCount: 0,
  faces: [],
  isMine: false,
  ...extra,
});

const milestone = (name: string, dueDate: string, status: MilestoneStatus): Milestone => ({
  id: '00000000-0000-4000-8000-00000000000' + name.length,
  name,
  dueDate,
  status,
  doneOn: null,
});

describe('status chips', () => {
  it('counts open as everything not completed', () => {
    const projects = [
      project(ProjectStatus.Active),
      project(ProjectStatus.Active),
      project(ProjectStatus.Planning),
      project(ProjectStatus.OnHold),
      project(ProjectStatus.Completed),
    ];
    expect(filterCounts(projects)).toEqual({
      open: 4,
      active: 2,
      planning: 1,
      on_hold: 1,
      completed: 1,
    });
    expect(matchesFilter(project(ProjectStatus.Completed), ProjectsFilter.Open)).toBe(false);
  });
});

describe('milestones', () => {
  it('rounds progress and handles none', () => {
    expect(milestonePercent(2, 3)).toBe(67);
    expect(milestonePercent(0, 0)).toBe(0);
  });

  it('finds the next one not done, by due date', () => {
    const next = nextMilestone([
      milestone('Launch', '2027-03-12', MilestoneStatus.Upcoming),
      milestone('Design', '2026-11-20', MilestoneStatus.Done),
      milestone('Beta', '2027-01-15', MilestoneStatus.InProgress),
    ]);
    expect(next?.name).toBe('Beta');
    expect(nextMilestone([milestone('Done', '2026-01-01', MilestoneStatus.Done)])).toBeNull();
  });
});

describe('numbers', () => {
  it('counts days and full-time people', () => {
    expect(daysBetween('2026-12-20', '2027-03-12')).toBe(82);
    expect(daysBetween('2027-01-02', '2027-01-01')).toBe(-1);
    expect(fullTimeEquivalent([{ allocation: 40 }, { allocation: 80 }, { allocation: 100 }])).toBe(
      2.2,
    );
  });
});

describe('weekWith', () => {
  const current = [
    { projectId: 'atr', code: 'ATR', name: 'Atrium', allocation: 70 },
    { projectId: 'nva', code: 'NVA', name: 'Nova', allocation: 30 },
  ];

  it('adds the new share to their other projects, replacing what they have here', () => {
    const week = weekWith(
      current,
      { id: 'nva', code: 'NVA', name: 'Nova', status: ProjectStatus.Active },
      50,
    );
    expect(week.total).toBe(120);
    expect(week.parts.map((p) => `${p.code} ${p.allocation}`)).toEqual(['ATR 70', 'NVA 50']);
  });

  it("adds nothing for a project that doesn't count", () => {
    const week = weekWith(
      current,
      { id: 'mrd', code: 'MRD', name: 'Meridian', status: ProjectStatus.OnHold },
      50,
    );
    expect(week.total).toBe(100);
  });
});

describe('timeline', () => {
  const today = '2026-12-20';

  it('draws an open end past today, and progress only with milestones', () => {
    const [open, done] = timelineBars(
      [
        project(ProjectStatus.Active, { endDate: null, milestonesDone: 1, milestonesTotal: 4 }),
        project(ProjectStatus.Planning, { startDate: '2027-02-01', endDate: null }),
      ],
      today,
    );
    expect(open).toMatchObject({ name: 'NVA · Nova', end: '2027-03-20', progress: 25 });
    expect(done!.end).toBe('2027-05-02');
    expect(done).not.toHaveProperty('progress');
  });

  it('colours by health, and greys paused and finished projects', () => {
    expect(timelineColor(project(ProjectStatus.Active, { health: ProjectHealth.AtRisk }))).toBe(
      'var(--kn-warning)',
    );
    expect(timelineColor(project(ProjectStatus.OnHold, { health: ProjectHealth.Blocked }))).toBe(
      'var(--kn-muted)',
    );
    expect(timelineColor(project(ProjectStatus.Completed))).toBe('var(--kn-subtle)');
  });

  it('fits the whole span into the width it has', () => {
    const days = timelineDays([
      { start: '2026-08-01', end: '2027-01-29' },
      { start: '2027-01-01', end: '2027-07-19' },
    ]);
    expect(days).toBe(357);
    expect(fitDayWidth(900, days)).toBe(2.5);
    expect(fitDayWidth(300, days)).toBe(2);
    expect(fitDayWidth(2000, 10)).toBe(28);
  });
});

const membership = (code: string, extra: Partial<PersonProject> = {}): PersonProject => ({
  projectId: `00000000-0000-4000-8000-0000000000${code.length}${code.charCodeAt(0) % 10}`,
  code,
  name: code,
  client: null,
  status: ProjectStatus.Active,
  health: ProjectHealth.OnTrack,
  leadName: null,
  role: 'Frontend',
  allocation: 50,
  joinedOn: '2026-10-01',
  leftOn: null,
  endDate: null,
  nextMilestone: null,
  isCurrent: true,
  counted: true,
  ...extra,
});

describe("someone's projects", () => {
  it('splits now from before and adds up only what counts', () => {
    const list = [
      membership('NVA', { allocation: 50 }),
      membership('ATR', { allocation: 70 }),
      membership('MRD', { status: ProjectStatus.OnHold, counted: false, allocation: 20 }),
      membership('PAY', { isCurrent: false, counted: false, leftOn: '2026-10-01' }),
    ];
    const { now, before } = splitProjects(list);
    expect(now.map((p) => p.code)).toEqual(['NVA', 'ATR', 'MRD']);
    expect(before.map((p) => p.code)).toEqual(['PAY']);
    const week = weekOf(now);
    expect(week.total).toBe(120);
    expect(week.parts.map((p) => p.code)).toEqual(['ATR', 'NVA']);
  });

  it('names how full a week is', () => {
    expect([130, 100, 60, 30, 0].map(weekTone)).toEqual(['over', 'ok', 'ok', 'room', 'none']);
  });
});

describe('allocation grid', () => {
  const row = (name: string, total: number, codes: [string, ProjectStatus][]): AllocationRow => ({
    id: `00000000-0000-4000-8000-${String(total).padStart(12, '0')}`,
    name,
    title: 'Engineer',
    photoVersion: null,
    department: 'Engineering',
    totalAllocation: total,
    projects: codes.map(([code, status]) => ({
      projectId: `00000000-0000-4000-9000-00000000${code}`.slice(0, 36),
      code,
      name: code,
      status,
      allocation: 50,
    })),
  });

  it('lists each open project once, on hold last, and counts the extremes', () => {
    const rows = [
      row('Rahul', 120, [
        ['NVA', ProjectStatus.Active],
        ['ATR', ProjectStatus.Active],
      ]),
      row('Lakshmi', 0, [['MRD', ProjectStatus.OnHold]]),
      row('Ishita', 30, [
        ['HLX', ProjectStatus.Planning],
        ['ATR', ProjectStatus.Active],
      ]),
    ];
    expect(allocationColumns(rows).map((c) => c.code)).toEqual(['ATR', 'HLX', 'NVA', 'MRD']);
    const stats = allocationStats(rows);
    expect(stats.over.map((r) => r.name)).toEqual(['Rahul']);
    expect(stats.room.map((r) => r.name)).toEqual(['Ishita']);
    expect(stats.none.map((r) => r.name)).toEqual(['Lakshmi']);
  });
});
