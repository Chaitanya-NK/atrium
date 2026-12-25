'use client';

import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Badge,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@kineticui/ui';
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
    <Table className="min-w-[880px]">
      <TableHead>
        <TableRow className="text-subtle text-left text-xs">
          <TableHeader className="px-5 py-3 font-medium">{t('columns.person')}</TableHeader>
          <TableHeader className="px-3 py-3 font-medium">{t('columns.job')}</TableHeader>
          <TableHeader className="px-3 py-3 font-medium">{t('columns.manager')}</TableHeader>
          <TableHeader className="px-3 py-3 font-medium">{t('columns.id')}</TableHeader>
          <TableHeader className="px-3 py-3 font-medium">
            {t(`columns.${DATE_COLUMN[stage]}`)}
          </TableHeader>
          <TableHeader className="px-5 py-3 font-medium">{t('columns.status')}</TableHeader>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((person) => (
          <TableRow key={person.employeeId}>
            <TableCell className="px-5 py-3">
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
            </TableCell>
            <TableCell className="px-3 py-3">
              <span className="block">{person.title}</span>
              <span className="text-subtle block text-xs">
                {person.department} · {person.location}
              </span>
            </TableCell>
            <TableCell className="text-muted px-3 py-3">{person.managerName ?? '—'}</TableCell>
            <TableCell className="text-muted px-3 py-3 font-mono text-xs">
              {person.empCode}
            </TableCell>
            <TableCell className="text-muted px-3 py-3 whitespace-nowrap">
              {day(
                DATE_COLUMN[stage] === 'lastDay'
                  ? (person.lastWorkingDay ?? person.joinDate)
                  : person.joinDate,
              )}
            </TableCell>
            <TableCell className="px-5 py-3">{status(person)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
