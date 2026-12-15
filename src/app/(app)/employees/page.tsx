import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { EMPLOYEE_MANAGE_ROLES, EmployeesScreen } from '@/features/employees';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('employees');
  return { title: t('title') };
}

async function EmployeesForAllowed() {
  await connection();
  const session = await getSession();
  // A friendly gate. The real one is in SQL: every hr_* function checks employee.manage.
  if (!session || !EMPLOYEE_MANAGE_ROLES.some((role) => session.roles.includes(role))) notFound();
  return <EmployeesScreen now={new Date().toISOString()} />;
}

export default function EmployeesPage() {
  return (
    <Suspense fallback={null}>
      <EmployeesForAllowed />
    </Suspense>
  );
}
