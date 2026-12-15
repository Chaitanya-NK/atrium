'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Skeleton } from '@kineticui/ui';
import { ROUTES } from '@/shared/constants/routes';
import { useMyProfile } from '../hooks/use-my-profile';

/** /me/profile → your own profile page, where every card is editable. */
export function MyProfileRedirect() {
  const router = useRouter();
  const mine = useMyProfile();

  useEffect(() => {
    if (mine.data) router.replace(ROUTES.person(mine.data.employeeId));
  }, [mine.data, router]);

  return (
    <div className="p-8">
      <Skeleton className="h-48 rounded-2xl" />
    </div>
  );
}
