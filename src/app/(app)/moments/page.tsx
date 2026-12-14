import { Suspense } from 'react';
import { connection } from 'next/server';
import { MomentsScreen } from '@/features/moments';

async function MomentsNow() {
  await connection();
  return <MomentsScreen now={new Date().toISOString()} />;
}

export default function MomentsPage() {
  return (
    <Suspense fallback={null}>
      <MomentsNow />
    </Suspense>
  );
}
