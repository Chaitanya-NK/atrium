'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { EmptyState, SkeletonDashboard } from '@kineticui/ui';
import {
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  DashboardIcon,
  SparkleIcon,
  SunIcon,
  UserPlusIcon,
} from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { AnnouncementBanner } from '@/features/announcements';
import { TodayCard } from '@/features/attendance';
import { useOnboardingViewer } from '@/features/onboarding';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { OutToday } from '../components/out-today';
import { StatLink } from '../components/stat-link';
import { useHomeSummary } from '../hooks/use-home-summary';

interface HomeScreenProps {
  /** Today as 'YYYY-MM-DD', worked out on the server for this request. */
  today: string;
}

export function HomeScreen({ today }: HomeScreenProps) {
  const t = useTranslations('home');
  const format = useFormatter();
  const summary = useHomeSummary();
  const onboarding = useOnboardingViewer();
  const onboardingTasks = onboarding.data?.openTasks ?? 0;

  const dateOnly = (value: string, style: 'long' | 'short') =>
    format.dateTime(parseDateOnly(value), {
      weekday: style === 'long' ? 'long' : undefined,
      day: 'numeric',
      month: style === 'long' ? 'long' : 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  if (summary.isPending) {
    return (
      <div className="p-8">
        <SkeletonDashboard />
      </div>
    );
  }

  if (summary.isError) {
    return (
      <div className="p-8">
        <EmptyState
          icon={<DashboardIcon />}
          title={t('errorTitle')}
          description={t('errorDescription')}
        />
      </div>
    );
  }

  const data = summary.data;

  return (
    <div className="flex flex-col gap-8 p-8">
      <AnnouncementBanner />
      <header>
        <h1 className="font-display text-4xl font-semibold tracking-tight">
          {t('greeting', { name: data.firstName })}
        </h1>
        <p className="text-muted mt-2">{t('today', { date: dateOnly(today, 'long') })}</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatLink
          href={ROUTES.leaves}
          label={t('leaveAvailable')}
          value={data.leaveAvailable}
          hint={t('leaveAvailableHint')}
          icon={<CalendarIcon />}
        />
        <StatLink
          href={ROUTES.leaves}
          label={t('myPending')}
          value={data.myPending}
          icon={<ClockIcon />}
        />
        {data.canApprove ? (
          <StatLink
            href={ROUTES.approvals}
            label={t('approvalsWaiting')}
            value={data.approvalsWaiting}
            icon={<CheckCircleIcon />}
          />
        ) : null}
        {onboarding.data?.hasWelcome ? (
          <StatLink
            href={ROUTES.welcome}
            label={t('welcome')}
            value={onboarding.data.welcomeTodos}
            hint={t('welcomeHint')}
            icon={<SparkleIcon />}
          />
        ) : null}
        {onboardingTasks > 0 ? (
          <StatLink
            href={ROUTES.onboarding}
            label={t('onboardingTasks')}
            value={onboardingTasks}
            hint={t('onboardingTasksHint')}
            icon={<UserPlusIcon />}
          />
        ) : null}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <TodayCard compact />
        <section className="border-border bg-surface flex flex-col gap-2 rounded-2xl border p-5">
          <h2 className="text-sm font-medium">{t('nextLeave')}</h2>
          {data.nextLeave ? (
            <>
              <p className="font-display text-2xl font-semibold">
                {format.dateTimeRange(
                  parseDateOnly(data.nextLeave.start),
                  parseDateOnly(data.nextLeave.end),
                  {
                    day: 'numeric',
                    month: 'short',
                    timeZone: DATE_ONLY_TIME_ZONE,
                  },
                )}
              </p>
              <p className="text-muted text-sm">{data.nextLeave.type}</p>
            </>
          ) : (
            <p className="text-muted text-sm">{t('noNextLeave')}</p>
          )}
        </section>

        <section className="border-border bg-surface flex flex-col gap-2 rounded-2xl border p-5">
          <h2 className="flex items-center gap-2 text-sm font-medium">
            <SunIcon size={16} className="text-accent" /> {t('nextHoliday')}
          </h2>
          {data.nextHoliday ? (
            <>
              <p className="font-display text-2xl font-semibold">
                {dateOnly(data.nextHoliday.date, 'short')}
              </p>
              <p className="text-muted text-sm">{data.nextHoliday.name}</p>
            </>
          ) : (
            <p className="text-muted text-sm">{t('noNextHoliday')}</p>
          )}
        </section>

        <OutToday people={data.outToday} />
      </div>
    </div>
  );
}
