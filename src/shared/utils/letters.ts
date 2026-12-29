import { DATE_ONLY_TIME_ZONE, parseDateOnly } from './date.utils';

/**
 * Relieving and experience letters: filling HR's wording with one person's facts. Shared by the
 * browser's preview and the server's PDF, so both say exactly the same thing.
 */

/** What a letter needs to know about the person. */
export interface LetterPerson {
  name: string;
  empCode: string;
  title: string;
  department: string;
  joinDate: string;
  lastDay: string;
  /** The exit_reason enum: resigned, end_of_contract, let_go, other. */
  exitReason: string | null;
  pronouns: string | null;
}

/** A letter ready to lay out: its heading and paragraphs, fields filled in. */
export interface FilledLetter {
  heading: string;
  paragraphs: string[];
}

const LONG_DATE = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: DATE_ONLY_TIME_ZONE,
});

/** "6 November 2023". */
export function letterDate(dateOnly: string): string {
  return LONG_DATE.format(parseDateOnly(dateOnly));
}

/** "he/him" → his/him, "she/her" → her/her, anything else → their/them. */
export function pronounsOf(pronouns: string | null): { hisHer: string; himHer: string } {
  const first = (pronouns ?? '')
    .trim()
    .toLowerCase()
    .split(/[\s/,]+/)[0];
  if (first === 'he') return { hisHer: 'his', himHer: 'him' };
  if (first === 'she') return { hisHer: 'her', himHer: 'her' };
  return { hisHer: 'their', himHer: 'them' };
}

const possessive = (name: string) => (name.endsWith('s') ? `${name}'` : `${name}'s`);

/** One sentence on why they left. Nothing for being let go or "other": a letter needn't say. */
export function exitReasonSentence(firstName: string, reason: string | null): string {
  switch (reason) {
    case 'resigned':
      return `${firstName} resigned, and we accepted the resignation.`;
    case 'end_of_contract':
      return `${possessive(firstName)} contract came to its planned end.`;
    default:
      return '';
  }
}

export function letterFields(person: LetterPerson): Record<string, string> {
  const firstName = person.name.split(' ')[0] ?? person.name;
  const { hisHer, himHer } = pronounsOf(person.pronouns);
  return {
    name: person.name,
    first_name: firstName,
    employee_id: person.empCode,
    title: person.title,
    department: person.department,
    join_date: letterDate(person.joinDate),
    last_day: letterDate(person.lastDay),
    exit_reason: exitReasonSentence(firstName, person.exitReason),
    his_her: hisHer,
    him_her: himHer,
  };
}

/** Fills {fields}; an unknown one stays as written, so HR can see it. */
export function fillText(text: string, fields: Record<string, string>): string {
  return text.replace(/\{([a-z_]+)\}/g, (whole, key: string) => fields[key] ?? whole);
}

/** Blank lines split paragraphs; a sentence left empty (no exit reason) leaves no gap. */
export function fillLetter(heading: string, body: string, person: LetterPerson): FilledLetter {
  const fields = letterFields(person);
  return {
    heading: fillText(heading, fields).trim(),
    paragraphs: fillText(body, fields)
      .split(/\n\s*\n/)
      .map((p) => p.replace(/\s+/g, ' ').trim())
      .filter(Boolean),
  };
}

/** The {fields} a text uses that we don't fill in. */
export function unknownFields(text: string, known: readonly string[]): string[] {
  const used = [...text.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1] ?? '');
  return [...new Set(used.filter((f) => !known.includes(f)))];
}
