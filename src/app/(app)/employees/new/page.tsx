import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { AddEmployeeScreen, EMPLOYEE_MANAGE_ROLES } from '@/features/employees';
import { getSession } from '@/server/auth/get-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('employees.form');
  return { title: t('title') };
}

async function AddEmployeeForAllowed() {
  await connection();
  const session = await getSession();
  if (!session || !EMPLOYEE_MANAGE_ROLES.some((role) => session.roles.includes(role))) notFound();
  return <AddEmployeeScreen />;
}

export default function AddEmployeePage() {
  return (
    <Suspense fallback={null}>
      <AddEmployeeForAllowed />
    </Suspense>
  );
}
