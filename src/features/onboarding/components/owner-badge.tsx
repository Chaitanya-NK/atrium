'use client';

import { useTranslations } from 'next-intl';
import { Badge, type BadgeProps } from '@kineticui/ui';
import { OnboardingOwner } from '../enums/onboarding.enums';

const VARIANT: Record<OnboardingOwner, BadgeProps['variant']> = {
  [OnboardingOwner.Hr]: 'info',
  [OnboardingOwner.It]: 'soft',
  [OnboardingOwner.Manager]: 'warning',
  [OnboardingOwner.Joiner]: 'success',
  [OnboardingOwner.Buddy]: 'outline',
};

/** Who does a task: HR, IT, the manager, the joiner or the buddy. */
export function OwnerBadge({ owner }: { owner: OnboardingOwner }) {
  const t = useTranslations('onboarding.owner');
  return (
    <Badge variant={VARIANT[owner]} size="sm">
      {t(owner)}
    </Badge>
  );
}
