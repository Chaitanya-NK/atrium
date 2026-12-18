import type { OrgPerson } from '../schemas/org.schema';

export interface OrgIndex {
  byId: ReadonlyMap<string, OrgPerson>;
  /** Direct reports of each person, in the order given (by name). */
  reportsOf: ReadonlyMap<string, readonly OrgPerson[]>;
  /** People with no manager here: the top of the chart. */
  roots: readonly OrgPerson[];
}

const NONE: readonly OrgPerson[] = [];

/** Turns the flat list into a tree. A manager who isn't in the list (left) makes a root. */
export function indexOrg(people: readonly OrgPerson[]): OrgIndex {
  const byId = new Map(people.map((p) => [p.id, p]));
  const reportsOf = new Map<string, OrgPerson[]>();
  const roots: OrgPerson[] = [];
  for (const person of people) {
    const manager = person.managerId ? byId.get(person.managerId) : undefined;
    if (!manager || manager.id === person.id) {
      roots.push(person);
      continue;
    }
    const list = reportsOf.get(manager.id) ?? [];
    list.push(person);
    reportsOf.set(manager.id, list);
  }
  return { byId, reportsOf, roots };
}

export const reportsOf = (index: OrgIndex, id: string): readonly OrgPerson[] =>
  index.reportsOf.get(id) ?? NONE;

/** Everyone below a person, at any depth. */
export function teamSize(index: OrgIndex, id: string): number {
  let count = 0;
  const stack = [...reportsOf(index, id)];
  const seen = new Set<string>([id]);
  while (stack.length) {
    const next = stack.pop()!;
    if (seen.has(next.id)) continue;
    seen.add(next.id);
    count += 1;
    stack.push(...reportsOf(index, next.id));
  }
  return count;
}

/**
 * The chain from the top of the chart down to this person (ids, top first), or [] if they
 * aren't on it. Stops at a loop instead of running forever.
 */
export function pathTo(index: OrgIndex, id: string): string[] {
  const chain: string[] = [];
  const seen = new Set<string>();
  let current = index.byId.get(id);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    chain.unshift(current.id);
    current = current.managerId ? index.byId.get(current.managerId) : undefined;
  }
  return chain;
}

export interface OrgLevel {
  /** Whose reports this row shows; null for the top row. */
  parentId: string | null;
  people: readonly OrgPerson[];
}

/** The rows on screen for an open path: the top, then the reports of each person on the path. */
export function levelsFor(index: OrgIndex, path: readonly string[]): OrgLevel[] {
  const levels: OrgLevel[] = [{ parentId: null, people: index.roots }];
  for (const id of path) {
    const reports = reportsOf(index, id);
    if (reports.length === 0) break;
    levels.push({ parentId: id, people: reports });
  }
  return levels;
}
