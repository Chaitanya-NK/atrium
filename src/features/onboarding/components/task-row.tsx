'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Checkbox } from '@kineticui/ui';
import type { OnboardingOwner } from '../enums/onboarding.enums';
import { OwnerBadge } from './owner-badge';

interface TaskRowProps {
  title: string;
  hint: string | null;
  owner: OnboardingOwner;
  /** Who it is, under the badge: a name, or "IT team". */
  ownerName?: string | null;
  done: boolean;
  /** The due day, already worded. */
  due: string;
  late: boolean;
  /** "Done by Neha", or "Added by Neha" while it's open. */
  note?: string | null;
  /** null: the viewer can't tick it. */
  onToggle: ((done: boolean) => void) | null;
  pending?: boolean;
  /** A button on the right: Assign, Pick a buddy, Remove. */
  action?: ReactNode;
}

/** One task on a checklist: tick, title, who does it and when. */
export function TaskRow({
  title,
  hint,
  owner,
  ownerName,
  done,
  due,
  late,
  note,
  onToggle,
  pending,
  action,
}: TaskRowProps) {
  const t = useTranslations('onboarding.task');
  return (
    <li className="border-border flex items-center gap-4 border-b px-4 py-3 last:border-b-0">
      <Checkbox
        checked={done}
        disabled={!onToggle || pending}
        onCheckedChange={(on) => onToggle?.(on === true)}
        aria-label={done ? t('untick', { title }) : t('tick', { title })}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={done ? 'text-muted line-through' : 'font-medium'}>{title}</span>
        {hint || note ? (
          <span className="text-subtle truncate text-xs">
            {[hint, note].filter(Boolean).join(' · ')}
          </span>
        ) : null}
      </span>
      <span className="flex w-28 shrink-0 flex-col items-start gap-0.5">
        <OwnerBadge owner={owner} />
        {ownerName ? <span className="text-subtle truncate text-xs">{ownerName}</span> : null}
      </span>
      <span
        className={`w-36 shrink-0 text-right text-sm whitespace-nowrap ${
          done ? 'text-success' : late ? 'text-danger font-medium' : 'text-muted'
        }`}
      >
        {done ? t('done') : late ? t('late', { due }) : due}
      </span>
      <span className="flex w-32 shrink-0 justify-end">{action}</span>
    </li>
  );
}
