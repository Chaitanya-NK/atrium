'use client';

import { useTranslations } from 'next-intl';
import { Badge } from '@kineticui/ui';
import type { AudienceItem } from '../schemas/announcements.schema';

export function AudienceChips({ all, items }: { all: boolean; items: readonly AudienceItem[] }) {
  const t = useTranslations('announcements');
  if (all) {
    return (
      <Badge variant="outline" size="sm">
        {t('everyone')}
      </Badge>
    );
  }
  return (
    <>
      {items.map((a) => (
        <Badge key={`${a.kind}:${a.id}`} variant="outline" size="sm">
          {a.kind === 'location' ? t('office', { name: a.name }) : a.name}
        </Badge>
      ))}
    </>
  );
}
