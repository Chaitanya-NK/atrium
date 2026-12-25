import { addDaysToDateOnly } from '@/shared/utils/date.utils';
import { COUNTED_STATUSES } from '../constants/projects.constants';
import {
  MilestoneStatus,
  ProjectHealth,
  ProjectsFilter,
  ProjectStatus,
} from '../enums/projects.enums';
import type { CandidateProject, Milestone, ProjectSummary } from '../schemas/projects.schema';

/** Which projects a status chip shows. Open is everything not completed. */
export function matchesFilter(project: ProjectSummary, filter: ProjectsFilter): boolean {
  if (filter === ProjectsFilter.Open) return project.status !== ProjectStatus.Completed;
  return (project.status as string) === filter;
}

/** How many projects each chip would show. */
export function filterCounts(projects: readonly ProjectSummary[]): Record<ProjectsFilter, number> {
  const counts = Object.fromEntries(Object.values(ProjectsFilter).map((f) => [f, 0])) as Record<
    ProjectsFilter,
    number
  >;
  for (const project of projects) {
    for (const filter of Object.values(ProjectsFilter)) {
      if (matchesFilter(project, filter)) counts[filter] += 1;
    }
  }
  return counts;
}

/** 0–100, for a progress bar. No milestones: 0. */
export function milestonePercent(done: number, total: number): number {
  return total === 0 ? 0 : Math.round((done / total) * 100);
}

/** The first milestone not done yet, by due date. */
export function nextMilestone(milestones: readonly Milestone[]): Milestone | null {
  return (
    [...milestones]
      .filter((m) => m.status !== MilestoneStatus.Done)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0] ?? null
  );
}

/** Whole days from one 'YYYY-MM-DD' to another (negative if `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** People working on it full time: the shares added up, to one decimal. */
export function fullTimeEquivalent(members: readonly { allocation: number }[]): number {
  return Math.round(members.reduce((sum, m) => sum + m.allocation, 0) / 10) / 10;
}

export interface WeekPart {
  code: string;
  name: string;
  allocation: number;
}

/**
 * Someone's week if they take `allocation` on this project: their other counted projects plus
 * this one (replacing what they have here now). A project that doesn't count (on hold,
 * completed) adds nothing.
 */
export function weekWith(
  current: readonly CandidateProject[],
  project: { id: string; code: string; name: string; status: ProjectStatus },
  allocation: number,
): { total: number; parts: WeekPart[] } {
  const parts: WeekPart[] = current
    .filter((p) => p.projectId !== project.id)
    .map((p) => ({ code: p.code, name: p.name, allocation: p.allocation }));
  if (COUNTED_STATUSES.includes(project.status)) {
    parts.push({ code: project.code, name: project.name, allocation });
  }
  return { total: parts.reduce((sum, p) => sum + p.allocation, 0), parts };
}

// ---- The timeline ----

/** A project with no end date draws this far past today (or past its start, if later). */
export const OPEN_END_DAYS = 90;

/** The bar colour: grey once it's paused or done, otherwise by health. */
export function timelineColor(project: Pick<ProjectSummary, 'status' | 'health'>): string {
  if (project.status === ProjectStatus.Completed) return 'var(--kn-subtle)';
  if (project.status === ProjectStatus.OnHold) return 'var(--kn-muted)';
  if (project.health === ProjectHealth.Blocked) return 'var(--kn-danger)';
  if (project.health === ProjectHealth.AtRisk) return 'var(--kn-warning)';
  return 'var(--kn-accent)';
}

export interface TimelineBar {
  id: string;
  name: string;
  start: string;
  end: string;
  /** Milestones done, in %; none when it has no milestones. */
  progress?: number;
  color: string;
}

/** One bar per project for the timeline. */
export function timelineBars(projects: readonly ProjectSummary[], today: string): TimelineBar[] {
  return projects.map((p) => ({
    id: p.id,
    name: `${p.code} · ${p.name}`,
    start: p.startDate,
    end: p.endDate ?? addDaysToDateOnly(today > p.startDate ? today : p.startDate, OPEN_END_DAYS),
    ...(p.milestonesTotal > 0
      ? { progress: milestonePercent(p.milestonesDone, p.milestonesTotal) }
      : {}),
    color: timelineColor(p),
  }));
}

/** Days the timeline spans, with the margin Kinetic's Gantt adds (2 days before, 3 after). */
export function timelineDays(bars: readonly Pick<TimelineBar, 'start' | 'end'>[]): number {
  if (bars.length === 0) return 0;
  const first = bars.reduce((min, b) => (b.start < min ? b.start : min), bars[0]!.start);
  const last = bars.reduce((max, b) => (b.end > max ? b.end : max), bars[0]!.end);
  return daysBetween(first, last) + 5;
}

/** Pixels per day so the whole timeline fits `width`, but never thinner than `min`. */
export function fitDayWidth(width: number, days: number, min = 2, max = 28): number {
  if (days <= 0 || width <= 0) return min;
  return Math.min(max, Math.max(min, Math.floor((width / days) * 10) / 10));
}
