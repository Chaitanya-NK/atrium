'use client';

import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { AvatarStack, Progress } from '@kineticui/ui';
import { photoSrc } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { avatarColor } from '@/shared/utils/avatar.utils';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { PROJECT_FACES_SHOWN } from '../constants/projects.constants';
import type { ProjectSummary } from '../schemas/projects.schema';
import { milestonePercent } from '../utils/projects.utils';
import { HealthBadge, ProjectCode, StatusBadge } from './project-badges';

export function ProjectCard({ project }: { project: ProjectSummary }) {
  const t = useTranslations('projects');
  const format = useFormatter();
  const day = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const dates = project.endDate
    ? `${day(project.startDate)} – ${day(project.endDate)}`
    : t('card.openEnd', { start: day(project.startDate) });

  return (
    <Link
      href={ROUTES.project(project.id)}
      className="border-border bg-surface hover:bg-surface-raised flex w-full flex-col gap-4 rounded-2xl border p-5 transition-colors focus-visible:outline-2"
    >
      <div className="flex items-start gap-3">
        <ProjectCode code={project.code} />
        <div className="min-w-0 flex-1">
          <p className="font-display truncate text-lg font-semibold">{project.name}</p>
          <p className="text-subtle truncate text-xs">
            {project.client
              ? t('clientLine', {
                  client: project.client,
                  billing: project.billable ? t('billable') : t('notBillable'),
                })
              : t('internal')}
          </p>
        </div>
        <HealthBadge health={project.health} status={project.status} />
      </div>

      {project.description ? (
        <p className="text-muted line-clamp-2 text-sm">{project.description}</p>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <div className="text-subtle flex justify-between text-xs">
          <span>{t('card.milestones')}</span>
          <span>
            {project.milestonesTotal > 0
              ? t('card.milestonesDone', {
                  done: project.milestonesDone,
                  total: project.milestonesTotal,
                })
              : t('card.noMilestones')}
          </span>
        </div>
        <Progress
          size="sm"
          value={milestonePercent(project.milestonesDone, project.milestonesTotal)}
          aria-label={t('card.milestones')}
        />
      </div>

      <div className="border-border mt-auto flex flex-wrap items-center gap-3 border-t pt-4">
        {project.faces.length > 0 ? (
          <AvatarStack
            size="sm"
            max={PROJECT_FACES_SHOWN}
            avatars={project.faces.map((f) => ({
              src: photoSrc(f.id, f.photoVersion),
              alt: f.name,
              color: avatarColor(f.id),
            }))}
          />
        ) : null}
        <span className="text-muted min-w-0 flex-1 truncate text-sm">
          {project.lead ? t('card.lead', { name: project.lead.name }) : t('card.noLead')}
        </span>
        <StatusBadge status={project.status} />
        <span className="text-subtle text-xs whitespace-nowrap">{dates}</span>
      </div>
    </Link>
  );
}
