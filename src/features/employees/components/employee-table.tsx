'use client';

import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { Badge, Button } from '@kineticui/ui';
import { SendIcon } from '@kineticui/icons';
import { PersonAvatar } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { EmployeeStage, InviteState } from '../enums/employees.enums';
import type { Employee } from '../schemas/employees.schema';
import { inviteState } from '../utils/employees.utils';

type BadgeVariant = 'success' | 'info' | 'warning' | 'neutral';

const STAGE_BADGE: Record<Exclude<EmployeeStage, EmployeeStage.Invited>, BadgeVariant> = {
  [EmployeeStage.Active]: 'success',
  [EmployeeStage.Leaving]: 'warning',
  [EmployeeStage.Exited]: 'neutral',
};

const INVITE_BADGE: Record<InviteState, BadgeVariant> = {
  [InviteState.Pending]: 'info',
  [InviteState.Expired]: 'warning',
  [InviteState.NotSent]: 'neutral',
};

/** Which date each tab shows: start for invites, last day for leavers. */
const DATE_COLUMN = {
  [EmployeeStage.Active]: 'joined',
  [EmployeeStage.Invited]: 'starts',
  [EmployeeStage.Leaving]: 'lastDay',
  [EmployeeStage.Exited]: 'lastDay',
} as const;

interface EmployeeTableProps {
  stage: EmployeeStage;
  rows: Employee[];
  now: Date;
  /** The person whose invite is being sent right now, if any. */
  sendingId: string | null;
  onSendInvite: (person: Employee) => void;
}

export function EmployeeTable({ stage, rows, now, sendingId, onSendInvite }: EmployeeTableProps) {
  const t = useTranslations('employees');
  const format = useFormatter();
  const invited = stage === EmployeeStage.Invited;

  const day = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  const status = (person: Employee) => {
    if (!invited) {
      const key = stage as Exclude<EmployeeStage, EmployeeStage.Invited>;
      return <Badge variant={STAGE_BADGE[key]}>{t(`status.${key}`)}</Badge>;
    }
    const state = inviteState(person, now);
    return (
      <span className="flex flex-wrap items-center gap-2">
        <Badge variant={INVITE_BADGE[state]}>
          {state === InviteState.Pending && person.inviteSentAt
            ? t('status.pending', { sent: format.relativeTime(new Date(person.inviteSentAt), now) })
            : t(`status.${state}`)}
        </Badge>
        <Button
          variant="ghost"
          size="sm"
          loading={sendingId === person.employeeId}
          disabled={sendingId !== null}
          onClick={() => onSendInvite(person)}
        >
          <SendIcon size={14} aria-hidden />
          {state === InviteState.NotSent ? t('sendInvite') : t('resend')}
        </Button>
      </span>
    );
  };

  return (
    <div className="border-border bg-surface overflow-x-auto rounded-2xl border">
      <table className="w-full min-w-[880px] border-collapse text-sm">
        <thead>
          <tr className="text-subtle text-left text-xs">
            <th className="px-5 py-3 font-medium">{t('columns.person')}</th>
            <th className="px-3 py-3 font-medium">{t('columns.job')}</th>
            <th className="px-3 py-3 font-medium">{t('columns.manager')}</th>
            <th className="px-3 py-3 font-medium">{t('columns.id')}</th>
            <th className="px-3 py-3 font-medium">{t(`columns.${DATE_COLUMN[stage]}`)}</th>
            <th className="px-5 py-3 font-medium">{t('columns.status')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((person) => (
            <tr key={person.employeeId} className="border-border border-t">
              <td className="px-5 py-3">
                <Link
                  href={ROUTES.employee(person.employeeId)}
                  className="flex items-center gap-3 rounded-lg focus-visible:outline-2"
                >
                  <PersonAvatar
                    id={person.employeeId}
                    name={person.name}
                    size="sm"
                    // Nobody who hasn't joined has a photo yet: skip the request.
                    photoVersion={invited ? null : undefined}
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{person.name}</span>
                    <span className="text-subtle block truncate text-xs">{person.email}</span>
                  </span>
                </Link>
              </td>
              <td className="px-3 py-3">
                <span className="block">{person.title}</span>
                <span className="text-subtle block text-xs">
                  {person.department} · {person.location}
                </span>
              </td>
              <td className="text-muted px-3 py-3">{person.managerName ?? '—'}</td>
              <td className="text-muted px-3 py-3 font-mono text-xs">{person.empCode}</td>
              <td className="text-muted px-3 py-3 whitespace-nowrap">
                {day(
                  DATE_COLUMN[stage] === 'lastDay'
                    ? (person.lastWorkingDay ?? person.joinDate)
                    : person.joinDate,
                )}
              </td>
              <td className="px-5 py-3">{status(person)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
