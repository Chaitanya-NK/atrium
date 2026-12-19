import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { FixApprovals } from '@/features/attendance';
import { ApprovalsScreen } from '@/features/leave';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('leave.approvals');
  return { title: t('title') };
}

export default function ApprovalsPage() {
  return <ApprovalsScreen more={<FixApprovals />} />;
}
