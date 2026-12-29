import { Suspense, type ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { UserCard } from '@/features/auth';
import { NotificationBell } from '@/features/notifications';
import { getSession } from '@/server/auth/get-session';
import { isWelcomeOnly } from '@/server/onboarding/welcome-only';
import { leavingState } from '@/server/exits/leaving';
import { policiesDueCount } from '@/server/policies/due-count';
import { AppSidebar } from '@/shared/components/layout/app-sidebar';
import { ROUTES } from '@/shared/constants/routes';

async function ShellSidebar() {
  const session = await getSession();
  if (!session) redirect(ROUTES.login);
  // Until their start date, a joiner has only the welcome page.
  if (await isWelcomeOnly(session.userId)) redirect(ROUTES.welcome);
  const [policies, leaving] = await Promise.all([
    policiesDueCount(session.userId),
    leavingState(session.userId),
  ]);
  return (
    <AppSidebar
      roles={session.roles}
      badges={{ policies, leaving: leaving.todo }}
      flags={{ leaving: leaving.leaving }}
      headerAction={<NotificationBell />}
      footer={<UserCard name={session.name} email={session.email} />}
    />
  );
}

interface AppLayoutProps {
  children: ReactNode;
}

export default function AppLayout({ children }: Readonly<AppLayoutProps>) {
  return (
    <div className="flex min-h-dvh">
      <Suspense fallback={<div className="border-border bg-surface w-64 border-r" />}>
        <ShellSidebar />
      </Suspense>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
