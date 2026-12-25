'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Badge, Button, Progress } from '@kineticui/ui';
import { PersonAvatar } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { OWNER_ORDER } from '../constants/onboarding.constants';
import { OnboardingOwner, OnboardingStage } from '../enums/onboarding.enums';
import { useDayLabels } from '../hooks/use-day-labels';
import type { BoardRow } from '../schemas/onboarding.schema';
import { percentDone } from '../utils/onboarding.utils';
import { OwnerBadge } from './owner-badge';

/** One joiner on HR's board: when they start, how far along, and each owner's share. */
export function JoinerCard({ row, today }: { row: BoardRow; today: string }) {
  const t = useTranslations('onboarding.board');
  const days = useDayLabels(today);
  const first = row.person.name.split(' ')[0] ?? row.person.name;

  const ownerName: Record<OnboardingOwner, string | null> = {
    [OnboardingOwner.Hr]: row.hr,
    [OnboardingOwner.It]: t('itTeam'),
    [OnboardingOwner.Manager]: row.manager,
    [OnboardingOwner.Joiner]: first,
    [OnboardingOwner.Buddy]: row.buddy?.name ?? null,
  };
  const owners = OWNER_ORDER.map((o) => row.owners.find((x) => x.owner === o)).filter(
    (x) => x !== undefined,
  );

  return (
    <article className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
      <header className="flex flex-wrap items-center gap-4">
        <PersonAvatar
          id={row.person.id}
          name={row.person.name}
          photoVersion={row.person.photoVersion}
        />
        <div className="flex min-w-[240px] flex-1 flex-col">
          <Link href={ROUTES.onboardingPerson(row.id)} className="font-medium hover:underline">
            {row.person.name}
          </Link>
          <span className="text-muted text-sm">
            {[
              row.person.title,
              row.department,
              row.location,
              row.manager ? t('manager', { name: row.manager }) : null,
              row.buddy ? t('buddy', { name: row.buddy.name }) : t('noBuddy'),
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </div>
        <div className="flex flex-col items-end">
          <span
            className={`font-display text-lg font-semibold ${
              row.stage === OnboardingStage.Soon ? 'text-warning' : ''
            }`}
          >
            {days.date(row.startDate)}
          </span>
          <span className="text-subtle text-xs">{days.countdown(row.startDate)}</span>
        </div>
        <div className="flex w-44 flex-col gap-1.5">
          <span className="text-muted text-xs">
            {t('progress', { done: row.done, total: row.total })}
          </span>
          <Progress
            size="sm"
            value={percentDone(row.done, row.total)}
            aria-label={t('progressLabel', { name: row.person.name })}
          />
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href={ROUTES.onboardingPerson(row.id)}>{t('open')}</Link>
        </Button>
      </header>

      <ul className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {owners.map((o) => (
          <li
            key={`owner-${o.owner}`}
            className="border-border flex flex-col gap-1 rounded-xl border px-3 py-2"
          >
            <span className="flex items-center justify-between gap-2">
              <OwnerBadge owner={o.owner} />
              <span className="text-muted font-mono text-xs">
                {o.done}/{o.total}
              </span>
            </span>
            <span
              className={`truncate text-xs ${ownerName[o.owner] ? 'text-subtle' : 'text-warning'}`}
            >
              {ownerName[o.owner] ?? t('notPicked')}
            </span>
          </li>
        ))}
      </ul>

      {row.late > 0 || row.stage === OnboardingStage.Done ? (
        <div className="flex flex-wrap gap-2">
          {row.late > 0 ? (
            <Badge variant="danger" size="sm">
              {t('late', { count: row.late, titles: row.lateTitles.join(', ') })}
            </Badge>
          ) : null}
          {row.stage === OnboardingStage.Done ? (
            <Badge variant="success" size="sm">
              {row.done === row.total ? t('allDone') : t('timeUp', { open: row.total - row.done })}
            </Badge>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
