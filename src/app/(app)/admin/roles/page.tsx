import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { ACCESS_READ_ROLES, AccessScreen } from '@/features/access';
import { getSession } from '@/server/auth/get-session';

async function AccessForAllowed() {
  await connection();
  const session = await getSession();
  // A friendly gate. The real one is in SQL: every access_* function checks the permission.
  if (!session || !ACCESS_READ_ROLES.some((role) => session.roles.includes(role))) notFound();
  return <AccessScreen now={new Date().toISOString()} />;
}

export default function RolesPage() {
  return (
    <Suspense fallback={null}>
      <AccessForAllowed />
    </Suspense>
  );
}
