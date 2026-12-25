import { addDaysToDateOnly, parseDateOnly } from '@/shared/utils/date.utils';
import { SOON_DAYS } from '../constants/onboarding.constants';
import { OnboardingPhase, OnboardingStage } from '../enums/onboarding.enums';
import type { BoardRow, MyTask } from '../schemas/onboarding.schema';

const PHASE_ORDER: readonly OnboardingPhase[] = Object.values(OnboardingPhase);

/** The group a task is shown in: before day 1, day 1, the first week, the first 30 days. */
export function phaseOf(dueDays: number): OnboardingPhase {
  if (dueDays < 0) return OnboardingPhase.Before;
  if (dueDays === 0) return OnboardingPhase.Day1;
  if (dueDays < 7) return OnboardingPhase.Week1;
  return OnboardingPhase.Month1;
}

/** Tasks in their phase groups, in phase order; empty groups left out. Order within is kept. */
export function groupByPhase<T extends { dueDays: number }>(
  tasks: readonly T[],
): { phase: OnboardingPhase; tasks: T[] }[] {
  return PHASE_ORDER.map((phase) => ({
    phase,
    tasks: tasks.filter((t) => phaseOf(t.dueDays) === phase),
  })).filter((g) => g.tasks.length > 0);
}

/** Not done, and its day has gone by. */
export function isLate(task: { doneAt: string | null; dueDate: string }, today: string): boolean {
  return task.doneAt === null && task.dueDate < today;
}

/** Whole days from one 'YYYY-MM-DD' to another (negative if `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseDateOnly(to).getTime() - parseDateOnly(from).getTime()) / 86_400_000);
}

export interface BoardStats {
  /** Starting within SOON_DAYS, and who's first. */
  soon: { count: number; next: BoardRow | null };
  /** Started, checklist not done yet. */
  first30: { count: number; names: string[] };
  /** Late tasks over everyone, and the person with the most. */
  late: { count: number; worst: BoardRow | null };
  /** Of those starting soon, how many have every before-day-1 task done. */
  ready: { ready: number; of: number };
}

export function boardStats(rows: readonly BoardRow[], today: string): BoardStats {
  const horizon = addDaysToDateOnly(today, SOON_DAYS);
  const soon = rows.filter((r) => r.stage === OnboardingStage.Soon);
  const coming = soon.filter((r) => r.startDate <= horizon);
  const started = rows.filter((r) => r.stage === OnboardingStage.First30);
  const open = rows.filter((r) => r.stage !== OnboardingStage.Done);
  const worst = open.reduce<BoardRow | null>(
    (best, r) => (r.late > 0 && (!best || r.late > best.late) ? r : best),
    null,
  );
  return {
    soon: { count: coming.length, next: coming[0] ?? null },
    first30: { count: started.length, names: started.map((r) => r.person.name.split(' ')[0]!) },
    late: { count: open.reduce((n, r) => n + r.late, 0), worst },
    ready: {
      ready: soon.filter((r) => r.beforeDone === r.beforeTotal).length,
      of: soon.length,
    },
  };
}

export interface MyJoiner {
  onboardingId: string;
  person: MyTask['person'];
  department: string;
  location: string;
  startDate: string;
  joinerTotal: number;
  joinerDone: number;
  tasks: MyTask[];
}

/** The viewer's tasks, one group per joiner, in the order they came (soonest start first). */
export function groupByJoiner(tasks: readonly MyTask[]): MyJoiner[] {
  const groups = new Map<string, MyJoiner>();
  for (const task of tasks) {
    const group = groups.get(task.onboardingId) ?? {
      onboardingId: task.onboardingId,
      person: task.person,
      department: task.department,
      location: task.location,
      startDate: task.startDate,
      joinerTotal: task.joinerTotal,
      joinerDone: task.joinerDone,
      tasks: [],
    };
    group.tasks.push(task);
    groups.set(task.onboardingId, group);
  }
  return [...groups.values()];
}

/** Percent done, rounded down so 99.5% doesn't read as finished. */
export function percentDone(done: number, total: number): number {
  return total === 0 ? 100 : Math.floor((done / total) * 100);
}
