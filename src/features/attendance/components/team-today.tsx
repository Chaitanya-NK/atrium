'use client';

import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { PersonAvatar } from '@/features/people';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { ROUTES } from '@/shared/constants/routes';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { firstName } from '@/shared/utils/string.utils';
import { DAY_KIND_CLASS, REMOTE_CLASS } from '../constants/attendance.constants';
import { DayKind, WorkMode } from '../enums/attendance.enums';
import type { TeamTodayMember } from '../schemas/attendance.schema';
import { formatMinutes } from '../utils/attendance.utils';

const working = (m: TeamTodayMember) => m.kind === DayKind.Open || m.kind === DayKind.Worked;

/** Who's in the office, remote, on leave or not in yet, then each person's day. */
export function TeamToday({
  members,
  today,
}: {
  members: readonly TeamTodayMember[];
  today: string;
}) {
  const t = useTranslations('attendance.team');
  const format = useFormatter();
  const time = (moment: string | null) =>
    moment
      ? format.dateTime(new Date(moment), {
          hour: 'numeric',
          minute: '2-digit',
          timeZone: APP_TIME_ZONE,
        })
      : '—';
  const date = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  const groups = [
    {
      key: 'office',
      tone: 'text-success',
      list: members.filter((m) => working(m) && m.mode === WorkMode.Office),
    },
    {
      key: 'remote',
      tone: 'text-info',
      list: members.filter((m) => working(m) && m.mode === WorkMode.Remote),
    },
    { key: 'leave', tone: 'text-warning', list: members.filter((m) => m.kind === DayKind.Leave) },
    { key: 'notIn', tone: 'text-muted', list: members.filter((m) => m.kind === DayKind.Today) },
  ] as const;

  const pill = (m: TeamTodayMember) => {
    if (m.kind === DayKind.Open)
      return {
        text: t(`status.${m.mode === WorkMode.Remote ? 'remote' : 'office'}`),
        cls: m.mode === WorkMode.Remote ? REMOTE_CLASS.chip : DAY_KIND_CLASS[DayKind.Worked]!.chip,
      };
    if (m.kind === DayKind.Worked) return { text: t('status.done'), cls: 'bg-info-soft text-info' };
    if (m.kind === DayKind.Leave)
      return {
        text: m.leaveUntil
          ? t('status.leaveUntil', { date: date(m.leaveUntil) })
          : t('status.leave'),
        cls: DAY_KIND_CLASS[DayKind.Leave]!.chip,
      };
    if (m.kind === DayKind.Holiday)
      return { text: m.label ?? t('status.holiday'), cls: DAY_KIND_CLASS[DayKind.Holiday]!.chip };
    if (m.kind === DayKind.Weekend)
      return { text: t('status.weekend'), cls: 'bg-surface-raised text-subtle' };
    return { text: t('status.notIn'), cls: 'bg-surface-raised text-muted' };
  };

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {groups.map((g) => (
          <div
            key={g.key}
            className="border-border bg-surface flex min-w-0 flex-col gap-0.5 rounded-2xl border p-4"
          >
            <span className="text-subtle text-xs">{t(`stats.${g.key}`)}</span>
            <span className={cn('font-display text-2xl font-semibold tabular-nums', g.tone)}>
              {g.list.length}
            </span>
            <span className="text-subtle truncate text-xs">
              {g.list.length ? g.list.map((m) => firstName(m.name)).join(', ') : '—'}
            </span>
          </div>
        ))}
      </div>

      <div className="border-border bg-surface overflow-x-auto rounded-2xl border">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <thead>
            <tr className="text-subtle text-left text-xs">
              <th className="px-5 py-3 font-medium">{t('columns.person')}</th>
              <th className="px-3 py-3 font-medium">{t('columns.today', { date: date(today) })}</th>
              <th className="px-3 py-3 font-medium">{t('columns.in')}</th>
              <th className="px-3 py-3 font-medium">{t('columns.out')}</th>
              <th className="px-5 py-3 font-medium">{t('columns.month')}</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => {
              const p = pill(m);
              return (
                <tr key={m.id} className="border-border border-t">
                  <td className="px-5 py-3">
                    <Link
                      href={ROUTES.person(m.id)}
                      className="flex items-center gap-3 rounded-lg focus-visible:outline-2"
                    >
                      <PersonAvatar
                        id={m.id}
                        name={m.name}
                        photoVersion={m.photoVersion}
                        size="sm"
                      />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{m.name}</span>
                        <span className="text-subtle block truncate text-xs">{m.title}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={cn('rounded-full px-2.5 py-0.5 text-xs whitespace-nowrap', p.cls)}
                    >
                      {p.text}
                    </span>
                  </td>
                  <td className="px-3 py-3 font-mono text-xs tabular-nums">{time(m.clockIn)}</td>
                  <td className="px-3 py-3 font-mono text-xs tabular-nums">{time(m.clockOut)}</td>
                  <td className="text-muted px-5 py-3">
                    {t('monthSummary', {
                      days: m.monthWorked,
                      average: m.monthWorked
                        ? formatMinutes(Math.round(m.monthMinutes / m.monthWorked))
                        : '—',
                    })}
                    {m.monthMissing > 0 ? (
                      <span className="text-danger">
                        {' '}
                        · {t('toFix', { count: m.monthMissing })}
                      </span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
