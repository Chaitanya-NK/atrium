import { Suspense, type ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { UserCard } from '@/features/auth';
import { NotificationBell } from '@/features/notifications';
import { GlobalSearch } from '@/features/search';
import { getSession } from '@/server/auth/get-session';
import { concernsWaitingCount } from '@/server/concerns/waiting-count';
import { isWelcomeOnly } from '@/server/onboarding/welcome-only';
import { leavingState } from '@/server/exits/leaving';
import { policiesDueCount } from '@/server/policies/due-count';
import { preferencesFor } from '@/server/settings/preferences';
import { surveysWaitingCount } from '@/server/surveys/waiting-count';
import { AppSidebar } from '@/shared/components/layout/app-sidebar';
import { UserPreferences } from '@/shared/components/preferences/user-preferences';
import { ROUTES } from '@/shared/constants/routes';

/** Signed in, their settings applied, the sidebar beside the page. */
async function Shell({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session) redirect(ROUTES.login);
  // Until their start date, a joiner has only the welcome page.
  if (await isWelcomeOnly(session.userId)) redirect(ROUTES.welcome);
  const [policies, surveys, concernsManage, leaving, preferences] = await Promise.all([
    policiesDueCount(session.userId),
    surveysWaitingCount(session.userId),
    concernsWaitingCount(session.userId),
    leavingState(session.userId),
    preferencesFor(session.userId),
  ]);
  return (
    <UserPreferences initial={preferences}>
      <div className="flex min-h-dvh">
        <AppSidebar
          roles={session.roles}
          badges={{ policies, surveys, concernsManage, leaving: leaving.todo }}
          flags={{ leaving: leaving.leaving }}
          headerAction={<NotificationBell />}
          search={<GlobalSearch roles={session.roles} flags={{ leaving: leaving.leaving }} />}
          footer={<UserCard name={session.name} email={session.email} />}
        />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </UserPreferences>
  );
}

interface AppLayoutProps {
  children: ReactNode;
}

export default function AppLayout({ children }: Readonly<AppLayoutProps>) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh">
          <div className="border-border bg-surface w-64 border-r" />
        </div>
      }
    >
      <Shell>{children}</Shell>
    </Suspense>
  );
}
