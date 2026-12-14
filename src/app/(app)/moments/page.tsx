import { Suspense } from 'react';
import { connection } from 'next/server';
import { MomentsScreen } from '@/features/moments';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';

async function MomentsNow() {
  await connection();
  return <MomentsScreen now={new Date().toISOString()} today={todayIn(APP_TIME_ZONE)} />;
}

export default function MomentsPage() {
  return (
    <Suspense fallback={null}>
      <MomentsNow />
    </Suspense>
  );
}
