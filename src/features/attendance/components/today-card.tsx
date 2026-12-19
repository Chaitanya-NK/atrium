'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { Badge, Button, SegmentedControl, Skeleton, toast } from '@kineticui/ui';
import { ClockIcon } from '@kineticui/icons';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { ROUTES } from '@/shared/constants/routes';
import { WorkMode } from '../enums/attendance.enums';
import { useAttendanceToday, useClockIn, useClockOut } from '../hooks/use-attendance';
import { formatMinutes, minutesBetween } from '../utils/attendance.utils';
import { useNow } from './use-now';

interface TodayCardProps {
  /** Home: smaller, with a link to the Attendance page. */
  compact?: boolean;
}

/** Clock in (office or remote) and out for today. Renders nothing for an account with no record. */
export function TodayCard({ compact = false }: TodayCardProps) {
  const t = useTranslations('attendance.today');
  const format = useFormatter();
  const today = useAttendanceToday();
  const clockIn = useClockIn();
  const clockOut = useClockOut();
  const now = useNow();
  const [mode, setMode] = useState<WorkMode>(WorkMode.Office);

  if (today.isPending)
    return <Skeleton className={compact ? 'h-36 rounded-2xl' : 'h-48 rounded-2xl'} />;
  if (today.isError || !today.data) return null;

  const data = today.data;
  const time = (moment: string) =>
    format.dateTime(new Date(moment), {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: APP_TIME_ZONE,
    });
  const stage = !data.clockIn ? 'out' : !data.clockOut ? 'working' : 'done';

  async function handleIn(chosen: WorkMode) {
    const result = await clockIn.mutateAsync({ mode: chosen });
    if (result.ok) toast.success(t('clockedIn', { time: time(result.data.clockIn) }));
    else toast.error(t(`errors.${result.code}`));
  }

  async function handleOut() {
    const result = await clockOut.mutateAsync();
    if (result.ok) toast.success(t('clockedOut', { time: time(result.data.clockOut) }));
    else toast.error(t(`errors.${result.code}`));
  }

  const pill =
    stage === 'out' ? (
      <Badge variant="neutral">{t('notIn')}</Badge>
    ) : stage === 'working' ? (
      <Badge variant="success">
        {t(data.mode === WorkMode.Remote ? 'workingRemote' : 'workingOffice')}
      </Badge>
    ) : (
      <Badge variant="info">{t('done')}</Badge>
    );

  return (
    <section
      aria-label={t('label')}
      className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5"
    >
      <div className="flex items-center gap-2.5">
        <h2 className="flex flex-1 items-center gap-2 text-sm font-medium">
          <ClockIcon size={16} className="text-accent" aria-hidden />
          {compact ? t('titleShort') : t('title')}
        </h2>
        {compact ? (
          <Link href={ROUTES.attendance} className="text-accent text-xs hover:underline">
            {t('open')}
          </Link>
        ) : (
          pill
        )}
      </div>

      {stage === 'out' ? (
        compact ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted min-w-36 flex-1 text-sm">{t('notInYet')}</span>
            <Button
              variant="outline"
              size="sm"
              loading={clockIn.isPending && clockIn.variables?.mode === WorkMode.Remote}
              onClick={() => void handleIn(WorkMode.Remote)}
            >
              {t('inRemote')}
            </Button>
            <Button
              size="sm"
              loading={clockIn.isPending && clockIn.variables?.mode === WorkMode.Office}
              onClick={() => void handleIn(WorkMode.Office)}
            >
              {t('inOffice')}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <span className="text-muted text-sm">{t('where')}</span>
            <SegmentedControl
              aria-label={t('where')}
              defaultValue={WorkMode.Office}
              value={mode}
              onValueChange={(value) => setMode(value as WorkMode)}
              options={[
                { value: WorkMode.Office, label: t('office') },
                { value: WorkMode.Remote, label: t('remote') },
              ]}
              className="self-start"
            />
            <Button
              className="self-start"
              loading={clockIn.isPending}
              onClick={() => void handleIn(mode)}
            >
              {t('clockIn')}
            </Button>
          </div>
        )
      ) : (
        <div className="flex flex-wrap items-end gap-6">
          <Figure label={t('in')} value={time(data.clockIn!)} />
          {stage === 'done' ? <Figure label={t('out')} value={time(data.clockOut!)} /> : null}
          <Figure
            label={stage === 'done' ? t('worked') : t('soFar')}
            value={formatMinutes(
              minutesBetween(data.clockIn!, data.clockOut ?? new Date(now).toISOString()),
            )}
          />
          <span className="flex-1" />
          {stage === 'working' ? (
            <Button
              variant="outline"
              size={compact ? 'sm' : 'md'}
              loading={clockOut.isPending}
              onClick={() => void handleOut()}
            >
              {t('clockOut')}
            </Button>
          ) : compact ? (
            pill
          ) : null}
        </div>
      )}

      {data.missingDays > 0 ? (
        <Link
          href={ROUTES.attendance}
          className="bg-danger-soft text-danger rounded-xl px-3 py-2 text-sm hover:underline"
        >
          {t('missing', { count: data.missingDays })}
        </Link>
      ) : !compact ? (
        <p className="text-subtle text-xs">
          {t('shift', { start: data.shiftStart, end: data.shiftEnd })}
        </p>
      ) : null}
    </section>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex flex-col">
      <span className="text-subtle text-xs">{label}</span>
      <span className="font-display text-2xl font-semibold tabular-nums">{value}</span>
    </span>
  );
}
