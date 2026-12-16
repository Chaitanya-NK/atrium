import { useTranslations } from 'next-intl';
import { Badge } from '@kineticui/ui';
import { EmployeeStage } from '../enums/employees.enums';

const VARIANT = {
  [EmployeeStage.Active]: 'success',
  [EmployeeStage.Invited]: 'info',
  [EmployeeStage.Leaving]: 'warning',
  [EmployeeStage.Exited]: 'neutral',
} as const;

/** Active / Invited / Leaving / Exited, coloured the same everywhere. */
export function StageBadge({ stage }: { stage: EmployeeStage }) {
  const t = useTranslations('employees.stages');
  return <Badge variant={VARIANT[stage]}>{t(stage)}</Badge>;
}
