import { describe, expect, it } from 'vitest';
import { TodayStatus } from '../enums/org.enums';
import type { OrgPerson } from '../schemas/org.schema';
import { indexOrg, levelsFor, pathTo, reportsOf, teamSize } from './org-chart.utils';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const person = (n: number, manager: number | null): OrgPerson => ({
  id: id(n),
  name: `Person ${n}`,
  title: 'Engineer',
  department: 'Engineering',
  location: 'Hyderabad',
  managerId: manager === null ? null : id(manager),
  teamId: null,
  teamName: null,
  photoVersion: null,
  onNotice: false,
  today: { status: TodayStatus.Working, label: null, until: null },
});

// 1 → 2 → 4, 5;  1 → 3;  6's manager (99) has left
const people = [
  person(1, null),
  person(2, 1),
  person(3, 1),
  person(4, 2),
  person(5, 2),
  person(6, 99),
];

describe('indexOrg', () => {
  const index = indexOrg(people);

  it('puts people without a manager here at the top', () => {
    expect(index.roots.map((p) => p.id)).toEqual([id(1), id(6)]);
  });

  it('lists direct reports in the order given', () => {
    expect(reportsOf(index, id(2)).map((p) => p.id)).toEqual([id(4), id(5)]);
    expect(reportsOf(index, id(4))).toEqual([]);
  });

  it('counts everyone below a person', () => {
    expect(teamSize(index, id(1))).toBe(4);
    expect(teamSize(index, id(2))).toBe(2);
    expect(teamSize(index, id(5))).toBe(0);
  });

  it('treats someone as their own manager as a root', () => {
    expect(indexOrg([person(7, 7)]).roots).toHaveLength(1);
  });
});

describe('pathTo', () => {
  const index = indexOrg(people);

  it('walks from the top down to the person', () => {
    expect(pathTo(index, id(5))).toEqual([id(1), id(2), id(5)]);
    expect(pathTo(index, id(6))).toEqual([id(6)]);
  });

  it('is empty for someone not on the chart', () => {
    expect(pathTo(index, id(42))).toEqual([]);
  });

  it('stops at a loop', () => {
    const loop = indexOrg([person(1, 2), person(2, 1)]);
    expect(pathTo(loop, id(1))).toEqual([id(2), id(1)]);
  });
});

describe('levelsFor', () => {
  const index = indexOrg(people);

  it('shows the top, then the reports of each person on the path', () => {
    const levels = levelsFor(index, [id(1), id(2)]);
    expect(levels.map((l) => l.parentId)).toEqual([null, id(1), id(2)]);
    expect(levels[2]?.people.map((p) => p.id)).toEqual([id(4), id(5)]);
  });

  it('adds no empty row for someone without reports', () => {
    expect(levelsFor(index, [id(1), id(3)])).toHaveLength(2);
  });
});
