import {
  CODE_PATTERN,
  FILE_MAX,
  FILE_MAX_BYTES,
  FILE_TYPES,
} from '../constants/concerns.constants';

/** A case code the way it's stored: capitals, no spaces or dashes. Null if it can't be one. */
export function normalCode(input: string): string | null {
  const plain = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return CODE_PATTERN.test(plain) ? plain.replace(/^RC(?=.{12}$)/, '') : null;
}

export type FileProblem = 'type' | 'size' | 'count';

/** Why a picked file can't be attached, or null. `already` is how many are attached so far. */
export function fileProblem(
  file: { type: string; size: number },
  already: number,
): FileProblem | null {
  if (already >= FILE_MAX) return 'count';
  if (!(FILE_TYPES as readonly string[]).includes(file.type)) return 'type';
  if (file.size < 1 || file.size > FILE_MAX_BYTES) return 'size';
  return null;
}
