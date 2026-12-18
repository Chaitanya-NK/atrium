'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Badge, Button } from '@kineticui/ui';
import { PersonAvatar } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import type { OrgPerson } from '../schemas/org.schema';
import { TodayBadge } from './today-badge';

interface OrgPersonPanelProps {
  person: OrgPerson;
  manager: OrgPerson | undefined;
  direct: number;
  total: number;
}

/** The selected person, under the chart: who they are, who they report to, how many below. */
export function OrgPersonPanel({ person, manager, direct, total }: OrgPersonPanelProps) {
  const t = useTranslations('org.chart');

  return (
    <section
      aria-label={t('selected', { name: person.name })}
      className="border-border bg-surface flex flex-wrap items-center gap-5 rounded-2xl border p-5"
    >
      <PersonAvatar
        id={person.id}
        name={person.name}
        photoVersion={person.photoVersion}
        size="lg"
      />
      <div className="min-w-[220px] flex-1">
        <p className="font-display flex flex-wrap items-center gap-2 text-lg font-semibold">
          {person.name}
          {person.onNotice ? <Badge variant="warning">{t('onNotice')}</Badge> : null}
        </p>
        <p className="text-muted text-sm">
          {person.title} · {person.department} · {person.location}
        </p>
      </div>
      <dl className="grid grid-cols-[repeat(4,auto)] gap-x-7 gap-y-1 text-sm">
        <dt className="text-subtle text-xs">{t('manager')}</dt>
        <dt className="text-subtle text-xs">{t('team')}</dt>
        <dt className="text-subtle text-xs">{t('reportsLabel')}</dt>
        <dt className="text-subtle text-xs">{t('today')}</dt>
        <dd>
          {manager ? (
            <Link href={ROUTES.person(manager.id)} className="hover:underline">
              {manager.name}
            </Link>
          ) : (
            '—'
          )}
        </dd>
        <dd>
          {person.teamId && person.teamName ? (
            <Link href={ROUTES.team(person.teamId)} className="hover:underline">
              {person.teamName}
            </Link>
          ) : (
            <span className="text-subtle">{t('noTeam')}</span>
          )}
        </dd>
        <dd>{direct > 0 ? t('reportsValue', { direct, total }) : t('none')}</dd>
        <dd>
          <TodayBadge today={person.today} />
        </dd>
      </dl>
      <Button asChild variant="outline" size="sm">
        <Link href={ROUTES.person(person.id)}>{t('viewProfile')}</Link>
      </Button>
    </section>
  );
}
