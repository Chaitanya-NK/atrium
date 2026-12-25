import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { ALLOCATION_COMPANY_ROLES, ALLOCATION_ROLES, AllocationScreen } from '@/features/projects';
import { getSession } from '@/server/auth/get-session';
import { RoleKey } from '@/shared/enums/role-key.enum';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('projects');
  return { title: t('allocation.title') };
}

async function ForRoles() {
  await connection();
  const session = await getSession();
  if (!session || !ALLOCATION_ROLES.some((role) => session.roles.includes(role))) notFound();
  return (
    <AllocationScreen
      canSeeCompany={ALLOCATION_COMPANY_ROLES.some((role) => session.roles.includes(role))}
      hasReports={session.roles.includes(RoleKey.Manager)}
    />
  );
}

export default function AllocationPage() {
  return (
    <Suspense fallback={null}>
      <ForRoles />
    </Suspense>
  );
}
