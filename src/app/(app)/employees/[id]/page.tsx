import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { EMPLOYEE_MANAGE_ROLES, EmployeeAdminScreen } from '@/features/employees';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('employees');
  return { title: t('title') };
}

interface EmployeeAdminPageProps {
  params: Promise<{ id: string }>;
}

async function EmployeeAdminForAllowed({ params }: EmployeeAdminPageProps) {
  await connection();
  const session = await getSession();
  if (!session || !EMPLOYEE_MANAGE_ROLES.some((role) => session.roles.includes(role))) notFound();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  return <EmployeeAdminScreen employeeId={id} />;
}

export default function EmployeeAdminPage(props: EmployeeAdminPageProps) {
  return (
    <Suspense fallback={null}>
      <EmployeeAdminForAllowed {...props} />
    </Suspense>
  );
}
