import 'server-only';
import { randomInt } from 'node:crypto';
import { CODE_ALPHABET } from '../constants/concerns.constants';

/**
 * A new case code, such as RC-7Q4M-9KX2-HB6T: 12 characters from a 32-letter alphabet, about 60
 * bits, from the operating system's random source. The database keeps only its hash.
 */
export function newCaseCode(): string {
  const chars = Array.from({ length: 12 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]);
  return `RC-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8).join('')}`;
}
