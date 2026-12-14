import { Suspense } from 'react';
import { connection } from 'next/server';
import { HomeScreen } from '@/features/home';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

async function HomeForToday() {
  await connection();
  return <HomeScreen today={todayIn(APP_TIME_ZONE)} />;
}

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <HomeForToday />
    </Suspense>
  );
}
