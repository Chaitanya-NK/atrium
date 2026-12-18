'use client';

import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { Badge } from '@kineticui/ui';
import { PersonAvatar } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { NextLeaveStatus } from '../enums/org.enums';
import type { BalanceLeft, NextLeave, TeamMemberRow } from '../schemas/org.schema';
import { TodayBadge } from './today-badge';

interface MyTeamTableProps {
  members: readonly TeamMemberRow[];
  /** Show the "Reports to" column: only when people further down are listed. */
  showManager: boolean;
  myEmployeeId: string | undefined;
}

export function MyTeamTable({ members, showManager, myEmployeeId }: MyTeamTableProps) {
  const t = useTranslations('org.myTeam');

  return (
    <div className="border-border bg-surface overflow-x-auto rounded-2xl border">
      <table className="w-full min-w-[960px] border-collapse text-sm">
        <thead>
          <tr className="text-subtle text-left text-xs">
            <th className="px-5 py-3 font-medium">{t('columns.person')}</th>
            <th className="px-3 py-3 font-medium">{t('columns.team')}</th>
            {showManager ? <th className="px-3 py-3 font-medium">{t('columns.manager')}</th> : null}
            <th className="px-3 py-3 font-medium">{t('columns.today')}</th>
            <th className="px-3 py-3 font-medium">{t('columns.leaveLeft')}</th>
            <th className="px-5 py-3 font-medium">{t('columns.nextLeave')}</th>
          </tr>
        </thead>
        <tbody>
          {members.map((m) => (
            <tr key={m.id} className="border-border border-t">
              <td className="px-5 py-3">
                <Link
                  href={ROUTES.person(m.id)}
                  className="flex items-center gap-3 rounded-lg focus-visible:outline-2"
                >
                  <PersonAvatar id={m.id} name={m.name} photoVersion={m.photoVersion} size="sm" />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 font-medium">
                      <span className="truncate">{m.name}</span>
                      {m.onNotice ? <Badge variant="warning">{t('onNotice')}</Badge> : null}
                    </span>
                    <span className="text-subtle block truncate text-xs">{m.title}</span>
                  </span>
                </Link>
              </td>
              <td className="px-3 py-3">
                {m.teamId && m.teamName ? (
                  <Link href={ROUTES.team(m.teamId)} className="hover:underline">
                    {m.teamName}
                  </Link>
                ) : (
                  <span className="text-subtle">—</span>
                )}
              </td>
              {showManager ? (
                <td className="text-muted px-3 py-3">
                  {m.managerId === myEmployeeId ? t('you') : (m.managerName ?? '—')}
                </td>
              ) : null}
              <td className="px-3 py-3">
                <TodayBadge today={m.today} />
              </td>
              <td className="px-3 py-3">
                <BalancesCell balances={m.balances} />
              </td>
              <td className="px-5 py-3">
                <NextLeaveCell leave={m.nextLeave} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BalancesCell({ balances }: { balances: readonly BalanceLeft[] | null }) {
  const t = useTranslations('org.myTeam');
  const format = useFormatter();
  if (balances === null) {
    return (
      <span className="text-subtle" title={t('balancesHidden')}>
        —<span className="sr-only">{t('balancesHidden')}</span>
      </span>
    );
  }
  if (balances.length === 0) return <span className="text-subtle">{t('noBalances')}</span>;
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1">
      {balances.map((b) => (
        <li key={b.code} className="flex items-center gap-1.5 whitespace-nowrap">
          <span aria-hidden className="size-2 rounded-full" style={{ background: b.color }} />
          <span className="text-muted">{b.name.replace(/ leave$/i, '')}</span>
          <span className="font-medium tabular-nums">{format.number(b.available)}</span>
        </li>
      ))}
    </ul>
  );
}

function NextLeaveCell({ leave }: { leave: NextLeave | null }) {
  const t = useTranslations('org.myTeam');
  const format = useFormatter();
  if (!leave) return <span className="text-subtle">—</span>;
  const dates = format.dateTimeRange(parseDateOnly(leave.start), parseDateOnly(leave.end), {
    day: 'numeric',
    month: 'short',
    timeZone: DATE_ONLY_TIME_ZONE,
  });
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="whitespace-nowrap">{dates}</span>
      <span className="text-subtle text-xs">{leave.typeName}</span>
      {leave.status === NextLeaveStatus.Pending ? (
        <Badge variant="warning">{t('pending')}</Badge>
      ) : null}
    </span>
  );
}
