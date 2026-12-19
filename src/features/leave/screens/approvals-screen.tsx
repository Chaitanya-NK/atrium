'use client';

import { useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { EmptyState, PageHeader, SkeletonList, toast } from '@kineticui/ui';
import { CheckCircleIcon } from '@kineticui/icons';
import { ApprovalCard } from '../components/approval-card';
import { RejectDialog } from '../components/reject-dialog';
import { useApprovals } from '../hooks/use-approvals';
import { useDecideLeave } from '../hooks/use-decide-leave';
import type { Approval } from '../schemas/leave.schema';

interface ApprovalsScreenProps {
  /** Other things waiting for a decision (attendance fixes), shown after leave. */
  more?: ReactNode;
}

export function ApprovalsScreen({ more }: ApprovalsScreenProps) {
  const t = useTranslations('leave.approvals');
  const approvals = useApprovals();
  const decide = useDecideLeave();
  const [rejecting, setRejecting] = useState<Approval | null>(null);

  const busyId = decide.isPending ? decide.variables?.requestId : undefined;

  async function handleDecision(approval: Approval, decision: 'approve' | 'reject', note?: string) {
    const result = await decide.mutateAsync({ requestId: approval.id, decision, note });
    if (result.ok) {
      setRejecting(null);
      toast.success(
        t(decision === 'approve' ? 'approved' : 'rejected', { name: approval.employeeName }),
      );
    } else {
      toast.error(t(`errors.${result.code}`));
    }
  }

  return (
    <div className="flex flex-col gap-6 p-8">
      <PageHeader title={t('title')} description={t('description')} />

      {more ? (
        <h2 className="font-display -mb-3 text-lg font-semibold">{t('leaveTitle')}</h2>
      ) : null}
      {approvals.isPending ? (
        <SkeletonList rows={3} />
      ) : approvals.isError || approvals.data.length === 0 ? (
        more ? (
          <p className="text-subtle text-sm">{t('noLeave')}</p>
        ) : (
          <EmptyState
            icon={<CheckCircleIcon />}
            title={t('empty')}
            description={t('emptyDescription')}
          />
        )
      ) : (
        <ul className="flex flex-col gap-3">
          {approvals.data.map((approval) => (
            <li key={approval.id}>
              <ApprovalCard
                approval={approval}
                busy={busyId === approval.id}
                onApprove={() => void handleDecision(approval, 'approve')}
                onReject={() => setRejecting(approval)}
              />
            </li>
          ))}
        </ul>
      )}

      {more}

      <RejectDialog
        employeeName={rejecting?.employeeName ?? null}
        busy={decide.isPending}
        onCancel={() => setRejecting(null)}
        onConfirm={(note) => {
          if (rejecting) void handleDecision(rejecting, 'reject', note);
        }}
      />
    </div>
  );
}
