'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Badge, Skeleton } from '@kineticui/ui';
import { FolderIcon } from '@kineticui/icons';
import { ProfileSectionCard, useMyProfile } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { usePersonProjects } from '../hooks/use-projects';
import type { PersonProject } from '../schemas/projects.schema';
import { splitProjects } from '../utils/projects.utils';
import { ProjectCode, StatusBadge } from './project-badges';

/** Past projects shown before "and N more". */
const BEFORE_SHOWN = 3;

/** The profile's Projects card: what they're on now and what they were on before. */
export function PersonProjectsCard({ employeeId }: { employeeId: string }) {
  const t = useTranslations('projects.profile');
  const tc = useTranslations('people.card');
  const tm = useTranslations('projects.mine');
  const list = usePersonProjects(employeeId);
  const isMe = useMyProfile().data?.employeeId === employeeId;
  const title = tc('sections.projects');
  const emptyText = tc(isMe ? 'emptyMine.projects' : 'empty.projects');

  const action = isMe ? (
    <Link href={ROUTES.myProjects} className="text-accent text-xs hover:underline">
      {t('openAll')}
    </Link>
  ) : undefined;

  if (list.isPending) {
    return (
      <ProfileSectionCard title={title} icon={<FolderIcon />}>
        <Skeleton className="h-16 rounded-xl" />
      </ProfileSectionCard>
    );
  }
  if (list.isError) {
    return (
      <ProfileSectionCard title={title} icon={<FolderIcon />}>
        <p className="text-subtle text-sm">{t('error')}</p>
      </ProfileSectionCard>
    );
  }

  const { now, before } = splitProjects(list.data.projects);
  const row = (p: PersonProject) => (
    <li key={`${p.projectId}-${p.joinedOn}`}>
      <Link
        href={ROUTES.project(p.projectId)}
        className="hover:bg-surface-raised -mx-2 flex items-center gap-3 rounded-lg px-2 py-1.5 focus-visible:outline-2"
      >
        <ProjectCode code={p.code} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{p.name}</span>
          <span className="text-subtle block truncate text-xs">
            {t('line', { role: p.role, allocation: p.allocation })}
          </span>
        </span>
        {p.isCurrent ? null : p.leftOn ? (
          <Badge variant="neutral">{tm('left')}</Badge>
        ) : (
          <StatusBadge status={p.status} />
        )}
      </Link>
    </li>
  );

  return (
    <ProfileSectionCard title={title} icon={<FolderIcon />} action={action}>
      {now.length === 0 && before.length === 0 ? (
        <p className="text-subtle text-sm">{emptyText}</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <h3 className="text-subtle text-xs font-medium">{t('now')}</h3>
            {now.length === 0 ? (
              <p className="text-subtle text-sm">—</p>
            ) : (
              <ul className="flex flex-col gap-0.5">{now.map(row)}</ul>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <h3 className="text-subtle text-xs font-medium">{t('before')}</h3>
            {before.length === 0 ? (
              <p className="text-subtle text-sm">—</p>
            ) : (
              <ul className="flex flex-col gap-0.5">
                {before.slice(0, BEFORE_SHOWN).map(row)}
                {before.length > BEFORE_SHOWN ? (
                  <li className="text-subtle px-0 py-1 text-xs">
                    {t('more', { count: before.length - BEFORE_SHOWN })}
                  </li>
                ) : null}
              </ul>
            )}
          </div>
        </div>
      )}
    </ProfileSectionCard>
  );
}
