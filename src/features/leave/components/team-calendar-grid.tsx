'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { PersonAvatar } from '@/features/people';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { TEAM_CALENDAR_COLORS } from '../constants/leave.constants';
import { LeaveRequestStatus, TeamRelation } from '../enums/leave.enums';
import type { TeamMember } from '../schemas/team-calendar.schema';
import { leaveOn, type CalendarDay } from '../utils/team-calendar.utils';

interface TeamCalendarGridProps {
  members: TeamMember[];
  days: CalendarDay[];
  /** date → holiday name */
  holidays: ReadonlyMap<string, string>;
  /** 'YYYY-MM-DD', outlined when it's in this month. */
  today: string;
}

/**
 * People down the side, days across: a filled cell is approved leave in its type's colour, a
 * dashed one pending, a lime column a holiday. Each row also has a plain-text summary for screen
 * readers, so the colours aren't the only way to read it.
 */
export function TeamCalendarGrid({ members, days, holidays, today }: TeamCalendarGridProps) {
  const t = useTranslations('teamCalendar');
  const format = useFormatter();

  const short = (date: string) =>
    format.dateTime(parseDateOnly(date), {
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const weekdayLetter = (date: string) =>
    format.dateTime(parseDateOnly(date), { weekday: 'narrow', timeZone: DATE_ONLY_TIME_ZONE });

  const columns = `184px repeat(${days.length}, minmax(22px, 1fr))`;

  return (
    <div className="border-border bg-surface overflow-x-auto rounded-2xl border">
      <div
        className="min-w-[960px] p-4"
        style={{ display: 'grid', gridTemplateColumns: columns, gap: 3 }}
      >
        <div className="text-subtle self-end pb-1 text-xs">{t('person')}</div>
        {days.map((d) => (
          <div
            key={d.date}
            className={cn(
              'flex flex-col items-center rounded-md py-1 text-[11px] tabular-nums',
              d.date === today
                ? 'text-accent font-semibold'
                : d.weekend
                  ? 'text-subtle'
                  : 'text-muted',
            )}
          >
            <span aria-hidden>{weekdayLetter(d.date)}</span>
            <span>{d.day}</span>
          </div>
        ))}

        {members.map((member) => {
          const relation = t(`relations.${member.relation}`);
          const summary = member.leaves.map((l) =>
            t('summary', {
              type: l.typeName,
              from: short(l.start),
              to: short(l.end),
              status: t(`statuses.${l.status}`),
            }),
          );
          return (
            <div key={member.employeeId} className="contents">
              <div className="flex min-w-0 items-center gap-2.5 pr-2">
                <PersonAvatar id={member.employeeId} name={member.name} size="sm" />
                <span className="min-w-0">
                  <span
                    className={cn(
                      'block truncate text-sm',
                      member.relation === TeamRelation.Me && 'font-semibold',
                    )}
                  >
                    {member.name}
                  </span>
                  <span className="text-subtle block truncate text-xs">
                    {relation || member.title}
                  </span>
                </span>
                <span className="sr-only">
                  {summary.length ? format.list(summary, { type: 'conjunction' }) : t('nothingOff')}
                </span>
              </div>
              {days.map((d) => {
                const holiday = holidays.get(d.date);
                const leave = leaveOn(member, d.date);
                const pending = leave?.status === LeaveRequestStatus.Pending;
                const label = leave
                  ? t('cell', {
                      date: short(d.date),
                      type: leave.typeName,
                      status: t(`statuses.${leave.status}`),
                    })
                  : holiday
                    ? t('holidayCell', { date: short(d.date), name: holiday })
                    : undefined;
                return (
                  <div
                    key={d.date}
                    title={label}
                    aria-hidden
                    className={cn(
                      'box-border h-7 rounded-[5px]',
                      !leave && !holiday && (d.weekend ? 'bg-transparent' : 'bg-surface-raised'),
                      d.date === today && 'ring-accent ring-1 ring-inset',
                    )}
                    style={
                      leave
                        ? pending
                          ? { border: `1.5px dashed ${leave.color}` }
                          : { background: leave.color }
                        : holiday
                          ? { background: TEAM_CALENDAR_COLORS.holiday, opacity: 0.55 }
                          : undefined
                    }
                  />
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
