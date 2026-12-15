'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { PROFILE_TAB_PARAM } from '../constants/people.constants';
import { ProfileTab } from '../enums/profile.enums';
import { parseProfileTab } from '../utils/profile.utils';

/** The open profile tab, kept in ?tab= so a link or a reload opens the same tab. */
export function useProfileTab() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tab = parseProfileTab(params.get(PROFILE_TAB_PARAM));

  function setTab(value: ProfileTab) {
    const next = new URLSearchParams(params.toString());
    if (value === ProfileTab.Overview) next.delete(PROFILE_TAB_PARAM);
    else next.set(PROFILE_TAB_PARAM, value);
    const query = next.toString();
    // replace, not push: switching tabs shouldn't fill the Back button's history.
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return { tab, setTab };
}
