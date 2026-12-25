import { describe, expect, it } from 'vitest';
import { OnboardingOwner, OnboardingPhase, OnboardingStage } from '../enums/onboarding.enums';
import type { BoardRow, MyTask } from '../schemas/onboarding.schema';
import {
  boardStats,
  daysBetween,
  groupByJoiner,
  groupByPhase,
  isLate,
  percentDone,
  phaseOf,
} from './onboarding.utils';

const person = (name: string) => ({
  id: crypto.randomUUID(),
  name,
  title: 'Engineer',
  photoVersion: null,
});

const row = (over: Partial<BoardRow>): BoardRow => ({
  id: crypto.randomUUID(),
  employeeId: crypto.randomUUID(),
  person: person('Riya Kapoor'),
  department: 'Engineering',
  location: 'Hyderabad',
  manager: 'Neha Gupta',
  buddy: null,
  hr: 'Deepika Krishnan',
  startDate: '2027-01-04',
  stage: OnboardingStage.Soon,
  total: 10,
  done: 5,
  late: 0,
  lateTitles: [],
  beforeTotal: 6,
  beforeDone: 6,
  owners: [],
  ...over,
});

describe('phaseOf', () => {
  it('groups by days from the start date', () => {
    expect([-14, -1, 0, 1, 6, 7, 29].map(phaseOf)).toEqual([
      OnboardingPhase.Before,
      OnboardingPhase.Before,
      OnboardingPhase.Day1,
      OnboardingPhase.Week1,
      OnboardingPhase.Week1,
      OnboardingPhase.Month1,
      OnboardingPhase.Month1,
    ]);
  });
});

describe('groupByPhase', () => {
  it('keeps phase order and leaves out empty groups', () => {
    const groups = groupByPhase([{ dueDays: 20 }, { dueDays: -3 }, { dueDays: -1 }]);
    expect(groups.map((g) => g.phase)).toEqual([OnboardingPhase.Before, OnboardingPhase.Month1]);
    expect(groups[0]!.tasks.map((t) => t.dueDays)).toEqual([-3, -1]);
  });
});

describe('isLate and daysBetween', () => {
  it('is late only when open and past its day', () => {
    expect(isLate({ doneAt: null, dueDate: '2026-12-24' }, '2026-12-25')).toBe(true);
    expect(isLate({ doneAt: null, dueDate: '2026-12-25' }, '2026-12-25')).toBe(false);
    expect(isLate({ doneAt: '2026-12-20T10:00:00Z', dueDate: '2026-12-01' }, '2026-12-25')).toBe(
      false,
    );
  });
  it('counts days across months', () => {
    expect(daysBetween('2026-12-25', '2027-01-04')).toBe(10);
    expect(daysBetween('2027-01-04', '2026-12-25')).toBe(-10);
  });
});

describe('boardStats', () => {
  it('counts who starts soon, who is in their first month, late tasks and readiness', () => {
    const riya = row({ person: person('Riya Kapoor'), startDate: '2027-01-04' });
    const arnav = row({
      person: person('Arnav Mehta'),
      startDate: '2026-12-26',
      late: 4,
      beforeDone: 3,
    });
    const far = row({ person: person('Zoya Khan'), startDate: '2027-03-01', beforeDone: 1 });
    const kabir = row({ person: person('Kabir Sethi'), stage: OnboardingStage.First30, late: 2 });
    const ira = row({ person: person('Ira Joshi'), stage: OnboardingStage.Done, late: 9 });
    const stats = boardStats([arnav, riya, far, kabir, ira], '2026-12-25');
    expect(stats.soon).toEqual({ count: 2, next: arnav });
    expect(stats.first30).toEqual({ count: 1, names: ['Kabir'] });
    expect(stats.late).toEqual({ count: 6, worst: arnav });
    expect(stats.ready).toEqual({ ready: 1, of: 3 });
  });
});

describe('groupByJoiner and percentDone', () => {
  it('keeps one group per joiner in the order they came', () => {
    const task = (onboardingId: string, title: string): MyTask => ({
      id: crypto.randomUUID(),
      onboardingId,
      person: person(onboardingId),
      department: 'Engineering',
      location: 'Hyderabad',
      startDate: '2027-01-04',
      joinerTotal: 5,
      joinerDone: 4,
      title,
      hint: null,
      owner: OnboardingOwner.Manager,
      dueDate: '2027-01-01',
      dueDays: -3,
      link: null,
      doneAt: null,
      doneBy: null,
      oneOff: false,
      canRemove: false,
      kitItem: null,
      kit: null,
    });
    const groups = groupByJoiner([task('a', '1'), task('b', '2'), task('a', '3')]);
    expect(groups.map((g) => [g.onboardingId, g.tasks.map((t) => t.title)])).toEqual([
      ['a', ['1', '3']],
      ['b', ['2']],
    ]);
  });
  it('rounds down, and an empty checklist is done', () => {
    expect(percentDone(199, 200)).toBe(99);
    expect(percentDone(0, 0)).toBe(100);
  });
});
