import { Suspense } from 'react';
import { connection } from 'next/server';
import { MomentDetailScreen } from '@/features/moments';

interface MomentPageProps {
  params: Promise<{ id: string }>;
}

async function MomentForRequest({ params }: MomentPageProps) {
  const { id } = await params;
  await connection();
  return <MomentDetailScreen id={id} now={new Date().toISOString()} />;
}

export default function MomentPage({ params }: MomentPageProps) {
  return (
    <Suspense fallback={null}>
      <MomentForRequest params={params} />
    </Suspense>
  );
}
