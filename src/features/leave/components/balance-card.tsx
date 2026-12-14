import { useTranslations } from 'next-intl';
import type { LeaveBalance } from '../schemas/leave.schema';

const PERCENT = 100;

interface BalanceCardProps {
  balance: LeaveBalance;
}

export function BalanceCard({ balance }: BalanceCardProps) {
  const t = useTranslations('leave.balance');
  const usedPercent = balance.accrued > 0 ? (balance.used / balance.accrued) * PERCENT : 0;
  const pendingPercent = balance.accrued > 0 ? (balance.pending / balance.accrued) * PERCENT : 0;

  return (
    <article className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
      <div className="flex items-center gap-2">
        <span className="size-2.5 rounded-full" style={{ backgroundColor: balance.color }} />
        <h3 className="text-sm font-medium">{balance.name}</h3>
      </div>

      <p className="flex items-baseline gap-2">
        <span className="font-display text-4xl font-semibold">{balance.available}</span>
        <span className="text-muted text-sm">
          {t('available')} · {t('of', { total: balance.accrued })}
        </span>
      </p>

      <div className="bg-surface-raised flex h-1.5 overflow-hidden rounded-full">
        <div className="bg-muted" style={{ width: `${usedPercent}%` }} />
        <div className="bg-warning" style={{ width: `${pendingPercent}%` }} />
      </div>

      <p className="text-subtle flex gap-4 text-xs">
        <span>{t('used', { days: balance.used })}</span>
        {balance.pending > 0 ? (
          <span className="text-warning">{t('pending', { days: balance.pending })}</span>
        ) : null}
      </p>
    </article>
  );
}
