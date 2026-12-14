import { AVATAR_COLORS } from '@/shared/constants/ui.constants';

/** A stable colour for a person: hash the id, pick from the palette. */
export function avatarColor(seed: string): string {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length] ?? AVATAR_COLORS[0];
}
