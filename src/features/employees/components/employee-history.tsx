'use client';

import type { ReactNode } from 'react';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { Skeleton } from '@kineticui/ui';
import { ClockIcon } from '@kineticui/icons';
import { PersonAvatar } from '@/features/people';
import { AtriumMark } from '@/shared/components/layout/atrium-mark';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { firstName } from '@/shared/utils/string.utils';
import { EmployeeHistoryAction, ExitReason, HistoryField } from '../enums/employees.enums';
import type {
  EmployeeHistory,
  EmployeeHistoryEntry,
  HistoryChange,
} from '../schemas/employees.schema';

/** Fields whose values are 'YYYY-MM-DD' days. */
const DATE_FIELDS = new Set([
  HistoryField.JoinDate,
  HistoryField.BirthDate,
  HistoryField.LastWorkingDay,
]);

const bold = (chunks: ReactNode) => <b className="font-semibold">{chunks}</b>;

interface EmployeeHistoryProps {
  /** Whose history: their name goes into lines like "added Sanjay". */
  name: string;
  history: EmployeeHistory | undefined;
  pending: boolean;
}

/** The History tab: who changed what and when, with each value before and after. */
export function EmployeeHistoryCard({ name, history, pending }: EmployeeHistoryProps) {
  const t = useTranslations('employees.history');
  const tReason = useTranslations('employees.offboard.reasons');
  const tRoles = useTranslations('access.roles');
  const format = useFormatter();
  const now = useNow();
  const first = firstName(name);

  const day = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  /** A value as people read it: days formatted, reasons named, nothing as "none". */
  const shown = (change: HistoryChange, value: string | null) => {
    if (value === null) return null;
    if (DATE_FIELDS.has(change.field)) return day(value);
    if (change.field === HistoryField.ExitReason) return tReason(value as ExitReason);
    return value;
  };

  /** One line per entry. No default case: a new action must get its own line. */
  const headline = (entry: EmployeeHistoryEntry) => {
    const actor = entry.actorName ?? t('system');
    const date = entry.lastWorkingDay ? day(entry.lastWorkingDay) : '';
    switch (entry.action) {
      case EmployeeHistoryAction.Created:
        return entry.invited
          ? t.rich('headlines.createdInvited', { actor, name: first, b: bold })
          : t.rich('headlines.created', { actor, name: first, b: bold });
      case EmployeeHistoryAction.InviteSent:
        return t.rich('headlines.inviteSent', { actor, b: bold });
      case EmployeeHistoryAction.JobUpdated:
        return t.rich('headlines.jobUpdated', { actor, b: bold });
      case EmployeeHistoryAction.OffboardingScheduled:
        return t.rich('headlines.offboardingScheduled', { actor, name: first, b: bold });
      case EmployeeHistoryAction.OffboardingChanged:
        return t.rich('headlines.offboardingChanged', { actor, name: first, b: bold });
      case EmployeeHistoryAction.OffboardingCancelled:
        return t.rich('headlines.offboardingCancelled', { actor, date, b: bold });
      case EmployeeHistoryAction.Exited:
        return t.rich('headlines.exited', { name: first, date, b: bold });
      case EmployeeHistoryAction.RolesChanged:
        return t.rich('headlines.rolesChanged', { actor, b: bold });
      case EmployeeHistoryAction.InviteAccepted:
        return entry.method === 'google'
          ? t.rich('headlines.acceptedGoogle', { name: first, b: bold })
          : t.rich('headlines.acceptedPassword', { name: first, b: bold });
    }
  };

  return (
    <section className="border-border bg-surface flex max-w-[760px] flex-col gap-2 rounded-2xl border p-6">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <ClockIcon size={16} className="text-accent" aria-hidden /> {t('title')}
      </h2>
      <p className="text-muted text-[13px]">{t('intro', { name: first })}</p>

      {pending ? (
        <Skeleton className="mt-2 h-40 rounded-xl" />
      ) : !history || history.entries.length === 0 ? (
        <p className="text-muted mt-2 text-sm">{t('empty')}</p>
      ) : (
        <ol className="mt-2 flex flex-col">
          {history.entries.map((entry) => (
            <li key={entry.id} className="border-border flex gap-3.5 border-t py-3.5">
              {entry.actorId && entry.actorName ? (
                <PersonAvatar id={entry.actorId} name={entry.actorName} size="sm" />
              ) : (
                <span className="flex size-8 flex-none items-center justify-center">
                  <AtriumMark />
                </span>
              )}
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <p className="text-sm">
                  {headline(entry)}
                  <span className="text-subtle ml-2 text-xs">
                    {format.relativeTime(new Date(entry.createdAt), now)}
                  </span>
                </p>

                {entry.changes.map((change) => (
                  <div key={change.field} className="flex flex-wrap items-center gap-2 text-[13px]">
                    <span className="text-subtle min-w-[96px]">{t(`fields.${change.field}`)}</span>
                    <ValueChip tone={change.from === null ? 'empty' : 'old'}>
                      {shown(change, change.from) ?? t('none')}
                    </ValueChip>
                    <span className="text-subtle" aria-hidden>
                      →
                    </span>
                    <ValueChip tone={change.to === null ? 'empty' : 'new'}>
                      {shown(change, change.to) ?? t('none')}
                    </ValueChip>
                  </div>
                ))}

                {entry.rolesAdded.length > 0 || entry.rolesRemoved.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2 text-[13px]">
                    {entry.rolesAdded.map((role) => (
                      <ValueChip key={`+${role}`} tone="new">
                        {t('rolesAdded')}: {tRoles(role)}
                      </ValueChip>
                    ))}
                    {entry.rolesRemoved.map((role) => (
                      <ValueChip key={`-${role}`} tone="old">
                        {t('rolesRemoved')}: {tRoles(role)}
                      </ValueChip>
                    ))}
                  </div>
                ) : null}

                {entry.reportsMoved.length > 0 ? (
                  <p className="text-muted text-[13px]">
                    {entry.reportsTo
                      ? t('reportsMoved', {
                          names: format.list(entry.reportsMoved, { type: 'conjunction' }),
                          manager: entry.reportsTo,
                        })
                      : t('reportsMovedNobody', {
                          names: format.list(entry.reportsMoved, { type: 'conjunction' }),
                        })}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      )}

      {history && history.total > history.entries.length ? (
        <p className="text-subtle text-xs">
          {t('limited', { shown: history.entries.length, total: history.total })}
        </p>
      ) : null}
    </section>
  );
}

const CHIP_TONE = {
  old: 'bg-danger-soft text-danger line-through decoration-1',
  new: 'bg-success-soft text-success',
  /** No value on that side ("none"): nothing was removed or added there. */
  empty: 'bg-surface-raised text-subtle',
} as const;

/** A value before (struck through) or after a change. */
function ValueChip({ tone, children }: { tone: keyof typeof CHIP_TONE; children: ReactNode }) {
  return <span className={`rounded-md px-2 py-0.5 ${CHIP_TONE[tone]}`}>{children}</span>;
}
