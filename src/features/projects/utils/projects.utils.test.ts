import { describe, expect, it } from 'vitest';
import {
  MilestoneStatus,
  ProjectHealth,
  ProjectsFilter,
  ProjectStatus,
} from '../enums/projects.enums';
import type { Milestone, ProjectSummary } from '../schemas/projects.schema';
import {
  daysBetween,
  filterCounts,
  fullTimeEquivalent,
  matchesFilter,
  milestonePercent,
  nextMilestone,
  fitDayWidth,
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
