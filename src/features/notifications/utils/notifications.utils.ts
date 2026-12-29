import type { Notification } from '../schemas/notifications.schema';

export interface BellChange {
  /** Newly read: null means "all of them". */
  read: string[] | null;
  dismissed: string[];
  /** Dismissed but still waiting on you: these stay. */
  kept: string[];
}

/** What the bell's new list means, compared with the list it was given. */
export function bellChange(
  before: readonly Pick<Notification, 'id' | 'read' | 'needsAction'>[],
  after: readonly { id: string; read?: boolean }[],
): BellChange {
  const next = new Map(after.map((n) => [n.id, n]));
  const gone = before.filter((n) => !next.has(n.id));
  const newlyRead = before.filter((n) => !n.read && next.get(n.id)?.read === true);
  const unreadBefore = before.filter((n) => !n.read).length;
  const allRead =
    unreadBefore > 1 && newlyRead.length === unreadBefore && after.every((n) => n.read);
  return {
    read: allRead ? null : newlyRead.map((n) => n.id),
    dismissed: gone.filter((n) => !n.needsAction).map((n) => n.id),
    kept: gone.filter((n) => n.needsAction).map((n) => n.id),
  };
}

/** Groups in the order given, by the day key of each item. */
export function groupByDay<T>(items: readonly T[], dayOf: (item: T) => string) {
  const groups: { day: string; items: T[] }[] = [];
  for (const item of items) {
    const day = dayOf(item);
    const last = groups.at(-1);
    if (last?.day === day) last.items.push(item);
    else groups.push({ day, items: [item] });
  }
  return groups;
}
