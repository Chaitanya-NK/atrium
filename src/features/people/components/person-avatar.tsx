'use client';

import type { ComponentProps } from 'react';
import { Avatar } from '@kineticui/ui';
import { avatarColor } from '@/shared/utils/avatar.utils';
import { PEOPLE_ENDPOINTS } from '../constants/people.constants';
import { useMyProfile } from '../hooks/use-my-profile';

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

/** The image URL for a person's avatar (see photoVersion above). */
export const photoSrc = (id: string, photoVersion?: number | null): string | undefined =>
  photoVersion === null ? undefined : PEOPLE_ENDPOINTS.photo(id, photoVersion);

/** Anyone's avatar: their photo if they have one, otherwise coloured initials. */
export function PersonAvatar({ id, name, photoVersion, ...rest }: PersonAvatarProps) {
  // My own version is always known (one cached query), so a photo I just changed shows
  // everywhere at once, instead of after the 5-minute cache on "unknown" avatars.
  const mine = useMyProfile();
  const version =
    photoVersion === undefined && mine.data?.employeeId === id
      ? mine.data.photoVersion
      : photoVersion;
  return <Avatar src={photoSrc(id, version)} alt={name} color={avatarColor(id)} {...rest} />;
}
