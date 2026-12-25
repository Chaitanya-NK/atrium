'use client';

import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { Badge, EmptyState, Skeleton } from '@kineticui/ui';
import { FolderIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { HealthBadge, ProjectCode, StatusBadge } from '../components/project-badges';
import { WeekBar } from '../components/week-bar';
import { ProjectStatus } from '../enums/projects.enums';
import { useMyProjects } from '../hooks/use-projects';
import type { PersonProject } from '../schemas/projects.schema';
import { splitProjects, weekOf, weekTone } from '../utils/projects.utils';

const TONE_TEXT = {
  over: 'text-warning',
  room: 'text-info',
  none: 'text-subtle',
  ok: 'text-foreground',
} as const;

export function MyProjectsScreen() {
  const t = useTranslations('projects');
  const format = useFormatter();
  const list = useMyProjects();

  const day = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const month = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      month: 'short',
      year: 'numeric',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const sub = (p: PersonProject) => {
    const lead = p.leadName ? t('mine.leadBy', { name: p.leadName }) : t('mine.noLead');
    return p.client
      ? t('mine.subClient', { client: p.client, lead })
      : t('mine.subInternal', { lead });
  };

  const header = (
    <div>
      <h1 className="font-display text-3xl font-semibold tracking-tight">{t('mine.title')}</h1>
      <p className="text-muted mt-1">{t('mine.subtitle')}</p>
    </div>
  );

  if (list.isPending) {
    return (
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
        {header}
        <Skeleton className="h-32 rounded-2xl" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
      </div>
    );
  }
  if (list.isError) {
    return (
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
        {header}
        <EmptyState
          icon={<FolderIcon />}
          title={t('mine.errorTitle')}
          description={t('mine.errorDescription')}
        />
      </div>
    );
  }

  const { now, before } = splitProjects(list.data.projects);
  const week = weekOf(now);
  const tone = weekTone(week.total);
  const anyOnHold = now.some((p) => !p.counted);

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      {header}

      <section
        aria-labelledby="my-week"
        className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5"
      >
        <div className="flex items-baseline gap-3">
          <h2 id="my-week" className="flex-1 font-semibold">
            {t('week.title')}
          </h2>
          <span className={`font-display text-2xl font-semibold ${TONE_TEXT[tone]}`}>
            {week.total}%
          </span>
        </div>
        <WeekBar parts={week.parts} total={week.total} legend />
        {tone === 'over' ? (
          <p className="border-warning/40 bg-warning-soft text-muted rounded-xl border px-3 py-2.5 text-sm">
            <strong className="text-warning font-semibold">{t('week.over')}</strong>{' '}
            {t('week.overMine')}
          </p>
        ) : tone === 'none' ? (
          <p className="text-subtle text-sm">{t('week.none')}</p>
        ) : null}
        {anyOnHold ? <p className="text-subtle text-xs">{t('week.onHoldNote')}</p> : null}
      </section>

      <h2 className="-mb-1 font-semibold">{t('mine.now')}</h2>
      {now.length === 0 ? (
        <EmptyState
          icon={<FolderIcon />}
          title={t('mine.emptyNow')}
          description={t('mine.emptyNowHint')}
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {now.map((p) => (
            <li key={`${p.projectId}-${p.joinedOn}`} className="flex">
              <Link
                href={ROUTES.project(p.projectId)}
                className="border-border bg-surface hover:bg-surface-raised flex w-full flex-col gap-4 rounded-2xl border p-5 transition-colors focus-visible:outline-2"
              >
                <div className="flex items-start gap-3">
                  <ProjectCode code={p.code} />
                  <div className="min-w-0 flex-1">
                    <p className="font-display truncate text-lg font-semibold">{p.name}</p>
                    <p className="text-subtle truncate text-xs">{sub(p)}</p>
                  </div>
                  {p.status === ProjectStatus.Active ? (
                    <HealthBadge health={p.health} status={p.status} />
                  ) : (
                    <StatusBadge status={p.status} />
                  )}
                </div>
                <dl className="grid grid-cols-3 gap-3 text-sm">
                  <div>
                    <dt className="text-subtle text-xs">{t('mine.role')}</dt>
                    <dd className="mt-0.5 truncate">{p.role}</dd>
                  </div>
                  <div>
                    <dt className="text-subtle text-xs">{t('mine.allocation')}</dt>
                    <dd className="mt-0.5 font-mono">{p.allocation}%</dd>
                  </div>
                  <div>
                    <dt className="text-subtle text-xs">{t('mine.since')}</dt>
                    <dd className="mt-0.5">{month(p.joinedOn)}</dd>
                  </div>
                </dl>
                <div className="border-border text-subtle mt-auto flex flex-wrap gap-3 border-t pt-3 text-xs">
                  <span className="min-w-0 flex-1 truncate">
                    {p.nextMilestone
                      ? t('mine.next', {
                          name: p.nextMilestone.name,
                          date: day(p.nextMilestone.dueDate),
                        })
                      : t('mine.noNext')}
                  </span>
                  <span>
                    {p.endDate ? t('mine.ends', { date: day(p.endDate) }) : t('mine.noEnd')}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <h2 className="-mb-1 font-semibold">{t('mine.before')}</h2>
      {before.length === 0 ? (
        <p className="text-subtle text-sm">{t('mine.emptyBefore')}</p>
      ) : (
        <ul className="border-border bg-surface divide-border divide-y rounded-2xl border">
          {before.map((p) => (
            <li key={`${p.projectId}-${p.joinedOn}`}>
              <Link
                href={ROUTES.project(p.projectId)}
                className="hover:bg-surface-raised flex flex-wrap items-center gap-4 px-5 py-3.5 focus-visible:outline-2"
              >
                <span className="text-subtle w-36 text-xs">
                  {month(p.joinedOn)} – {month(p.leftOn ?? p.endDate ?? p.joinedOn)}
                </span>
                <span className="min-w-[200px] flex-1">
                  <span className="block font-medium">{p.name}</span>
                  <span className="text-subtle block text-xs">{sub(p)}</span>
                </span>
                <span className="text-muted text-sm">
                  {t('profile.line', { role: p.role, allocation: p.allocation })}
                </span>
                {p.leftOn ? (
                  <Badge variant="neutral">{t('mine.left')}</Badge>
                ) : (
                  <StatusBadge status={p.status} />
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="text-subtle text-xs">{t('mine.timesheetsNote')}</p>
    </div>
  );
}
