import { addDaysToDateOnly, parseDateOnly } from '@/shared/utils/date.utils';
import type { QuestionKind } from '../constants/surveys.constants';

/** Days from one 'YYYY-MM-DD' to another. */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseDateOnly(to).getTime() - parseDateOnly(from).getTime()) / 86_400_000);
}

export interface RoundDates {
  opensOn: string;
  closesOn: string;
}

/** The first `count` rounds of a repeating survey. */
export function roundDates(
  opensOn: string,
  repeatWeeks: number,
  openDays: number,
  count: number,
): RoundDates[] {
  return Array.from({ length: count }, (_, i) => {
    const start = addDaysToDateOnly(opensOn, i * repeatWeeks * 7);
    return { opensOn: start, closesOn: addDaysToDateOnly(start, openDays - 1) };
  });
}

/** Share of people asked who answered, as a whole percent (0 when nobody was asked). */
export function answerRate(answered: number, invited: number): number {
  return invited > 0 ? Math.min(100, Math.round((100 * answered) / invited)) : 0;
}

export interface FormQuestion {
  kind: QuestionKind;
  text: string;
  low: string;
  high: string;
  options: string[];
}

export interface StoredQuestion {
  kind: QuestionKind;
  text: string;
  low?: string | null;
  high?: string | null;
  options?: readonly string[] | null;
}

/** A question as the form edits it: every field present, choices with at least two rows. */
export function toFormQuestion(
  q: StoredQuestion,
  labels: { low: string; high: string },
): FormQuestion {
  const choice = q.kind === 'single' || q.kind === 'multi';
  const options = [...(q.options ?? [])];
  while (choice && options.length < 2) options.push('');
  return {
    kind: q.kind,
    text: q.text,
    low: q.low ?? (q.kind === 'rating' ? labels.low : ''),
    high: q.high ?? (q.kind === 'rating' ? labels.high : ''),
    options: choice ? options : [],
  };
}

/** What the database stores for a question: only the fields its kind uses. */
export function toStoredQuestion(q: FormQuestion): StoredQuestion {
  return {
    kind: q.kind,
    text: q.text.trim(),
    low: q.kind === 'rating' ? q.low.trim() || null : null,
    high: q.kind === 'rating' ? q.high.trim() || null : null,
    options:
      q.kind === 'single' || q.kind === 'multi'
        ? q.options.map((o) => o.trim()).filter(Boolean)
        : [],
  };
}

export interface DraftAnswer {
  value: number | null;
  choices: number[];
  comment: string;
}

export const EMPTY_ANSWER: DraftAnswer = { value: null, choices: [], comment: '' };

/** Has every question but the comments been answered? */
export function isComplete(
  questions: readonly { id: string; kind: QuestionKind }[],
  answers: Readonly<Record<string, DraftAnswer>>,
): boolean {
  return questions.every((q) => {
    const a = answers[q.id];
    if (q.kind === 'comment') return true;
    if (q.kind === 'multi') return (a?.choices.length ?? 0) > 0;
    return a?.value !== null && a?.value !== undefined;
  });
}
