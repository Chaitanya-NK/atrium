import { Suspense } from 'react';
import { connection } from 'next/server';
import { HolidaysScreen } from '@/features/holidays';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { currentYearIn, todayIn } from '@/shared/utils/date.utils';

async function HolidaysForToday() {
  await connection();
  return <HolidaysScreen year={currentYearIn(APP_TIME_ZONE)} today={todayIn(APP_TIME_ZONE)} />;
}

export default function HolidaysPage() {
  return (
    <Suspense fallback={null}>
      <HolidaysForToday />
    </Suspense>
  );
}
