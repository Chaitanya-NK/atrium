import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { TicketScreen } from '@/features/helpdesk';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('helpdesk.mine');
  return { title: t('title') };
}

interface TicketPageProps {
  params: Promise<{ id: string }>;
}

async function TicketForId({ params }: TicketPageProps) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  await connection();
  return <TicketScreen ticketId={id} />;
}

export default function TicketPage(props: TicketPageProps) {
  return (
    <Suspense fallback={null}>
      <TicketForId {...props} />
    </Suspense>
  );
}
