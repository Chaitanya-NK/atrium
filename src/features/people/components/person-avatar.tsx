import type { ComponentProps } from 'react';
import { Avatar } from '@kineticui/ui';
import { avatarColor } from '@/shared/utils/avatar.utils';
import { PEOPLE_ENDPOINTS } from '../constants/people.constants';

type AvatarProps = ComponentProps<typeof Avatar>;

interface PersonAvatarProps extends Pick<AvatarProps, 'size' | 'status' | 'ring' | 'className'> {
  id: string;
  name: string;
  /**
   * number    → they have this photo version (cached for good: a new photo is a new URL)
   * null      → known to have no photo: initials, no request at all
   * undefined → not known here: ask the server (cached for 5 minutes either way)
   */
  photoVersion?: number | null;
}

/** Anyone's avatar: their photo if they have one, otherwise coloured initials. */
export function PersonAvatar({ id, name, photoVersion, ...rest }: PersonAvatarProps) {
  const src = photoVersion === null ? undefined : PEOPLE_ENDPOINTS.photo(id, photoVersion);
  return <Avatar src={src} alt={name} color={avatarColor(id)} {...rest} />;
}
