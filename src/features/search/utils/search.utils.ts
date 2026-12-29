import { PREFIX } from '../constants/search.constants';

export type SearchMode = 'all' | 'people' | 'actions' | 'records';

/** "@ne" → people only, "ne"; "> leave" → actions only, "leave". */
export function parseQuery(raw: string): { mode: SearchMode; text: string } {
  const trimmed = raw.trimStart();
  if (trimmed.startsWith(PREFIX.people)) return { mode: 'people', text: trimmed.slice(1).trim() };
  if (trimmed.startsWith(PREFIX.actions)) return { mode: 'actions', text: trimmed.slice(1).trim() };
  if (trimmed.startsWith(PREFIX.records)) return { mode: 'records', text: trimmed.slice(1).trim() };
  return { mode: 'all', text: raw.trim() };
}

const normalise = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/**
 * How well a built-in item (a page, an action, a setting) matches: every typed word must start a
 * word of the label or keywords. Higher is better; 0 is no match.
 */
export function matchScore(text: string, label: string, keywords: readonly string[] = []): number {
  const words = normalise(text).split(/\s+/).filter(Boolean);
  if (words.length === 0) return 1;
  const own = normalise(label);
  const all = `${own} ${normalise(keywords.join(' '))}`.split(/[^a-z0-9]+/).filter(Boolean);
  if (!words.every((w) => all.some((x) => x.startsWith(w)))) return 0;
  if (own.startsWith(words.join(' '))) return 3;
  const ownWords = own.split(/[^a-z0-9]+/);
  return words.every((w) => ownWords.some((x) => x.startsWith(w))) ? 2 : 1;
}

/** Keeps the items that match, best first, in their original order within a score. */
export function rank<T>(
  items: readonly T[],
  text: string,
  fields: (item: T) => [string, string[]],
) {
  return items
    .map((item, i) => {
      const [label, keywords] = fields(item);
      return { item, i, score: matchScore(text, label, keywords) };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((x) => x.item);
}
