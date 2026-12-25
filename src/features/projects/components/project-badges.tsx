'use client';

import { useTranslations } from 'next-intl';
import { Badge, type BadgeProps } from '@kineticui/ui';
import { ProjectHealth, ProjectStatus } from '../enums/projects.enums';

const STATUS_VARIANT: Record<ProjectStatus, BadgeProps['variant']> = {
  [ProjectStatus.Planning]: 'info',
  [ProjectStatus.Active]: 'soft',
  [ProjectStatus.OnHold]: 'neutral',
  [ProjectStatus.Completed]: 'outline',
};

const HEALTH_VARIANT: Record<ProjectHealth, BadgeProps['variant']> = {
  [ProjectHealth.OnTrack]: 'success',
  [ProjectHealth.AtRisk]: 'warning',
  [ProjectHealth.Blocked]: 'danger',
};

export function StatusBadge({ status }: { status: ProjectStatus }) {
  const t = useTranslations('projects.status');
  return <Badge variant={STATUS_VARIANT[status]}>{t(status)}</Badge>;
}

/** Health only means something while the project is going: none once it's completed. */
export function HealthBadge({ health, status }: { health: ProjectHealth; status: ProjectStatus }) {
  const t = useTranslations('projects.health');
  if (status === ProjectStatus.Completed) return null;
  return (
    <Badge variant={HEALTH_VARIANT[health]} dot>
      {t(health)}
    </Badge>
  );
}

/** The short code, like NVA, in its little box. */
export function ProjectCode({ code }: { code: string }) {
  return (
    <span className="bg-surface-raised text-accent shrink-0 rounded-lg px-2 py-1.5 font-mono text-xs font-semibold">
      {code}
    </span>
  );
}
