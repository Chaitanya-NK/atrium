'use client';

import { useTranslations } from 'next-intl';
import { RadioCard, RadioGroup } from '@kineticui/ui';
import { CONCERN_KINDS, KIND_GROUP, type ConcernKind } from '../constants/concerns.constants';

/** The four kinds, each saying who will read it. */
export function KindPicker({
  value,
  onChange,
}: {
  value: ConcernKind | null;
  onChange: (kind: ConcernKind) => void;
}) {
  const t = useTranslations('concerns');
  return (
    <RadioGroup
      value={value ?? ''}
      onValueChange={(v) => onChange(v as ConcernKind)}
      aria-label={t('new.kind')}
      className="grid gap-2.5 sm:grid-cols-2"
    >
      {CONCERN_KINDS.map((k) => (
        <RadioCard
          key={k}
          value={k}
          title={t(`kinds.${k}`)}
          description={
            <span className="flex flex-col gap-1">
              <span>{t(`kindHints.${k}`)}</span>
              <span className="text-muted">{t(`readBy.${KIND_GROUP[k]}`)}</span>
            </span>
          }
        />
      ))}
    </RadioGroup>
  );
}
