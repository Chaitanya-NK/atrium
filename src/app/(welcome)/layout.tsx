import { Suspense, type ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { UserCard } from '@/features/auth';
import { getSession } from '@/server/auth/get-session';
import { AtriumMark } from '@/shared/components/layout/atrium-mark';
import { ROUTES } from '@/shared/constants/routes';

async function WelcomeBar() {
  const session = await getSession();
  if (!session) redirect(ROUTES.login);
  return (
    <header className="border-border flex items-center gap-3 border-b px-7 py-3">
      <AtriumMark size={32} />
      <span className="font-display text-lg font-semibold">Atrium</span>
      <span className="flex-1" />
      <div className="w-72">
        <UserCard name={session.name} email={session.email} />
      </div>
    </header>
  );
}

/** A joiner's welcome page: its own simple frame, without the app's sidebar. */
export default function WelcomeLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="min-h-dvh">
      <Suspense fallback={<div className="border-border h-[61px] border-b" />}>
        <WelcomeBar />
      </Suspense>
      {children}
    </div>
  );
}
